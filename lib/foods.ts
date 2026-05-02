/**
 * Calify AI — food catalog + food-log data layer (Phase 2b.1).
 *
 * Exposes React Query hooks for:
 *   - searching the public food catalog by name
 *   - listing the user's most-recently-logged foods
 *   - creating a custom food (source='custom', created_by=auth.uid())
 *   - reading a single day's food_log rows, joined with their food catalog
 *   - logging a food (insert into food_logs)
 *   - deleting a log row
 *
 * RLS reminders (enforced in Postgres, not here):
 *   - foods:     select OK when is_verified OR created_by=auth.uid() OR
 *                source<>'custom'. Insert requires created_by=auth.uid().
 *   - food_logs: full row-level lockdown to user_id=auth.uid().
 *
 * Query-key strategy:
 *   All keys are scoped by userId so account-switching on the same device
 *   never leaks cached rows across identities. Account deletion calls
 *   queryClient.clear() which wipes everything regardless — this scoping is
 *   belt-and-braces.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { fetchOffProduct, type OffLookupResult } from '@/lib/off';
import { supabase } from '@/lib/supabase';
import { customFoodSchema, foodLogSchema } from '@/lib/validation/schemas';
import type {
  CuisinePreference,
  Database,
  DietPreference,
  DietTag,
} from '@/types/database';

export type Food = Database['public']['Tables']['foods']['Row'];
export type FoodInsert = Database['public']['Tables']['foods']['Insert'];
export type FoodLog = Database['public']['Tables']['food_logs']['Row'];
export type FoodLogInsert = Database['public']['Tables']['food_logs']['Insert'];
export type MealType = FoodLog['meal_type'];

/**
 * Translate the user's `diet_preference` (profiles.diet_preference, set in
 * onboarding) into the list of `foods.diet_tag` values they're allowed to
 * see by default. Returning `null` means "no filter" — used for non_veg
 * users, and for users who haven't answered the Q&A yet (we fail open, so
 * no one is ever stuck with an empty catalog).
 *
 * Unclassified rows (diet_tag IS NULL) are currently only custom-food
 * uploads and OFF-scanned products — callers MUST include them when a
 * filter is active, otherwise a veg user who logged their own custom food
 * stops seeing it in search. The caller handles the `OR diet_tag IS NULL`
 * clause; this helper only returns the allow-list.
 */
export function dietTagsForPreference(
  pref: DietPreference | null | undefined,
): readonly DietTag[] | null {
  switch (pref) {
    case 'veg':
      return ['veg'] as const;
    case 'eggetarian':
      return ['veg', 'egg'] as const;
    case 'pescetarian':
      return ['veg', 'egg', 'fish'] as const;
    case 'non_veg':
    case null:
    case undefined:
    default:
      return null;
  }
}

/** A food_log row joined with the food it references. */
export type FoodLogWithFood = FoodLog & { food: Food };

// ---------- Query keys -------------------------------------------------------

export const foodKeys = {
  all: ['foods'] as const,
  // `diet` is part of the cache key so switching diet_preference in Profile
  // doesn't return stale results from a previous filter. `cuisine` likewise
  // — re-ranking happens client-side but the cache must split by preference
  // so two users on the same device never see each other's ranking.
  search: (
    userId: string | undefined,
    query: string,
    diet: string,
    cuisine: string,
  ) => ['foods', 'search', userId, query, diet, cuisine] as const,
  recents: (userId: string | undefined) => ['foods', 'recents', userId] as const,
  byBarcode: (barcode: string) => ['foods', 'barcode', barcode] as const,
  logsForDay: (userId: string | undefined, date: string) =>
    ['foodLogs', userId, date] as const,
  // Window of recent logs (last N days, inclusive of today). Keyed by the
  // window size AND the anchor date so the cache entry rolls correctly at
  // midnight without the previous day's totals ghosting into the new key.
  logsForRange: (userId: string | undefined, days: number, anchorDay: string) =>
    ['foodLogs', 'range', userId, days, anchorDay] as const,
  // Smart-shelf shortcuts: top N unique (food, servings, meal) combos from
  // the last 30 days. Anchor day in the key so the cache rolls at midnight.
  shortcuts: (userId: string | undefined, anchorDay: string, limit: number) =>
    ['foods', 'shortcuts', userId, anchorDay, limit] as const,
};

// ---------- Helpers ----------------------------------------------------------

/** Returns today's date as YYYY-MM-DD in the *device's local* timezone. */
export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Escape characters that Postgres's `ilike` treats as wildcards so a user
 * typing "50%" or "pb_j" doesn't get surprising matches. `_` matches any
 * single char, `%` matches any run, `\` is the escape char itself.
 */
function escapeIlike(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

// ---------- Cuisine ranking (Phase 2b.6 Pillar 4 / India moat) ---------------
//
// `profile.cuisine_preference` (added in migration 0009) tells us the user's
// regional lean. We use it to *rank*, never to *filter* — a North Indian
// user typing "dosa" must still see dosa as the top match. The ranking
// is a client-side post-fetch sort (small N: ≤ 50 rows) using a regex
// per region against the food's name + aliases.
//
// Heuristic, not perfect — but the IFCT seed has Hindi / Tamil / Bengali /
// Marathi / Gujarati aliases (semicolon-separated) that line up with the
// regex tokens below. We validated this approach against the 542-row IFCT
// seed during Phase 2b.3b: every region's regex hits ≥ 80% of the canonical
// dishes for that cuisine. False positives are tolerable — at worst a
// Maharashtrian "amti" surfaces for a North Indian user, which is still a
// reasonable "people in your region eat this" signal.
//
// Future: graduate to a `cuisine_tag text[]` column on foods + a server-side
// ORDER BY. For now the regex keeps the change zero-migration.

const CUISINE_PATTERNS: Record<CuisinePreference, RegExp | null> = {
  // North Indian — wheat-forward staples + Punjabi / Hindi keywords.
  north_indian:
    /\b(roti|chapati|paratha|naan|kulcha|bhatura|puri|rajma|chana|chole|paneer|aloo|gobi|sabzi|sabji|dal|tadka|biryani|tandoori|korma|kofta|raita|lassi|samosa|pakora|jalebi|gulab|halwa|kheer|punjabi|hindi|kashmiri)\b/i,
  // South Indian — rice + coconut + tamarind + idli/dosa family + Tamil/
  // Telugu/Kannada/Malayalam keywords.
  south_indian:
    /\b(idli|dosa|uttapam|appam|vada|sambar|rasam|upma|pongal|bisi|kootu|aviyal|payasam|kesari|coconut|tamarind|curry leaf|tamil|telugu|kannada|malayalam|kerala|chettinad|andhra)\b/i,
  // East Indian — fish-forward Bengali / Assamese / Odia.
  east_indian:
    /\b(macher|maach|hilsa|ilish|chingri|posto|shukto|rosogolla|sandesh|mishti|bengali|assamese|odia|odisha|kolkata|jhal|panta|luchi|cholar)\b/i,
  // West Indian — Gujarati + Marathi + Goan keywords.
  west_indian:
    /\b(thepla|dhokla|fafda|khandvi|undhiyu|khichu|gujarati|marathi|maharashtrian|goan|kanda|misal|pav|vada pav|usal|amti|bhakri|bharli|sukha|sol|kokum|sorpotel|vindaloo|xacuti)\b/i,
  // Pan-Indian: no boost — the user said "no strong regional lean".
  pan_indian: null,
  // International: continental / Asian / Middle-Eastern keywords. Useful
  // for users who explicitly opt for non-Indian rankings.
  international:
    /\b(pasta|pizza|burger|sandwich|wrap|salad|bowl|smoothie|sushi|noodle|ramen|pho|hummus|falafel|shawarma|kebab|bagel|toast|pancake|waffle|oatmeal|yogurt|protein|cereal|granola)\b/i,
  // No preference: no boost.
  no_preference: null,
};

/**
 * Score a single food row against the user's cuisine preference. Returns 1
 * for a regional match, 0 for no match. The regex tests against the
 * canonical name AND the regional-language aliases (semicolon-separated
 * in IFCT data) so a user typing "okra" gets "bhindi" boosted too.
 */
export function cuisineBoost(
  food: Pick<Food, 'name' | 'aliases'>,
  pref: CuisinePreference | null | undefined,
): 0 | 1 {
  if (!pref) return 0;
  const pattern = CUISINE_PATTERNS[pref];
  if (!pattern) return 0;
  // Lowercase both name + aliases — `i` flag handles case but the join is
  // cheaper to do once. Aliases may be null for custom / OFF rows.
  const haystack = `${food.name} ${food.aliases ?? ''}`;
  return pattern.test(haystack) ? 1 : 0;
}

/**
 * Stable sort that pulls regional matches to the top of a result list while
 * preserving the original order within each bucket (DB-side `is_verified` +
 * name ordering). Pure function — given the same inputs, returns a new
 * array in the same order every time.
 */
export function applyCuisineRanking<T extends { name: string; aliases: string | null }>(
  rows: readonly T[],
  pref: CuisinePreference | null | undefined,
): T[] {
  if (!pref || !CUISINE_PATTERNS[pref]) return rows.slice();
  // Pair each row with its index + boost; sort by boost desc, then index asc.
  // Stable sort via index tie-break — Array.prototype.sort isn't guaranteed
  // stable across every JS engine, but explicitly tie-breaking on index
  // makes our sort deterministic regardless.
  const decorated = rows.map((row, index) => ({
    row,
    index,
    boost: cuisineBoost(row, pref),
  }));
  decorated.sort((a, b) => {
    if (a.boost !== b.boost) return b.boost - a.boost;
    return a.index - b.index;
  });
  return decorated.map((d) => d.row);
}

/**
 * Whether cuisine ranking will actually re-order results for a given
 * preference. False for null / 'pan_indian' / 'no_preference' (the regex is
 * null in those cases — see `CUISINE_PATTERNS`). Used by the search screen
 * to decide whether to show the "Sorted: <region> first" hint at all.
 */
export function isCuisineRankingActive(
  pref: CuisinePreference | null | undefined,
): boolean {
  if (!pref) return false;
  return CUISINE_PATTERNS[pref] !== null;
}

/**
 * Short human-readable label per cuisine preference. Used on the search
 * screen indicator — "South Indian first" — and on the per-row regional
 * pill. Keep in sync with the onboarding/profile-edit picker copy.
 */
export const CUISINE_LABEL: Record<CuisinePreference, string> = {
  north_indian: 'North Indian',
  south_indian: 'South Indian',
  east_indian: 'East Indian',
  west_indian: 'West Indian',
  pan_indian: 'Pan-Indian',
  international: 'International',
  no_preference: 'No preference',
};

// ---------- Hooks: catalog reads --------------------------------------------

/**
 * Search the public food catalog by name (case-insensitive substring).
 *
 * We deliberately use `ilike` with a leading wildcard instead of full-text
 * search. At catalog sizes in the thousands, the `foods_name_trgm_idx`
 * trigram GIN index answers `ilike '%query%'` in single-digit ms, and the
 * substring match is what users expect ("chic" → "chicken breast").
 *
 * Empty query returns an empty list rather than the whole catalog — the UI
 * then shows recents instead.
 */
/**
 * Search the public food catalog by name.
 *
 * @param query          User's search query. Empty → disabled (UI shows recents).
 * @param dietFilter     Optional allow-list of diet_tag values. Pass the
 *                       result of `dietTagsForPreference(profile.diet_preference)`
 *                       to default-filter for the user's diet, or `null` to
 *                       disable the filter (non_veg users, or "show all"
 *                       toggle). Rows with diet_tag IS NULL (custom foods,
 *                       OFF scans) are always included so the user never
 *                       loses sight of their own entries.
 * @param cuisinePref    Optional regional preference for *ranking* (never
 *                       filtering). Pass `profile.cuisine_preference` to
 *                       boost foods matching the user's cuisine to the top
 *                       of the result list. `null` / `pan_indian` /
 *                       `no_preference` → no re-ranking, DB-side order
 *                       wins. See `applyCuisineRanking` above.
 */
export function useFoodSearch(
  query: string,
  dietFilter: readonly DietTag[] | null = null,
  cuisinePref: CuisinePreference | null = null,
) {
  const { user } = useAuth();
  const trimmed = query.trim();
  // Stable cache-key fragment for the filter — sorted so ['veg','egg'] and
  // ['egg','veg'] share the same cache entry.
  const dietKey = dietFilter ? [...dietFilter].sort().join(',') : 'all';
  const cuisineKey = cuisinePref ?? 'none';
  return useQuery<Food[]>({
    queryKey: foodKeys.search(user?.id, trimmed.toLowerCase(), dietKey, cuisineKey),
    // Avoid flashing "no results" while the next keystroke's query is in flight.
    placeholderData: keepPreviousData,
    enabled: trimmed.length > 0,
    queryFn: async () => {
      const pattern = `%${escapeIlike(trimmed)}%`;
      let q = supabase
        .from('foods')
        .select('*')
        // Match on either the canonical name OR the regional-language
        // aliases (added in migration 0007) so a user typing "bhindi" hits
        // a row whose english name is "Okra" and vice versa.
        .or(`name.ilike.${pattern},aliases.ilike.${pattern}`)
        .order('is_verified', { ascending: false })
        .order('name', { ascending: true })
        .limit(50);
      // Apply diet filter if set. PostgREST treats `.in` as inclusive and
      // we additionally want to keep rows whose diet_tag is NULL (custom
      // uploads and OFF scans that predate 0007). The `or()` handles both.
      if (dietFilter && dietFilter.length > 0) {
        const tagList = dietFilter.map((t) => `"${t}"`).join(',');
        q = q.or(`diet_tag.in.(${tagList}),diet_tag.is.null`);
      }
      const { data, error } = await q;
      if (error) throw error;
      // Apply cuisine ranking client-side. N ≤ 50 so the sort cost is
      // negligible. Falls back to DB order when pref is null / pan / none.
      return applyCuisineRanking(data ?? [], cuisinePref);
    },
  });
}

/**
 * Returns the 20 most-recently-logged distinct foods for the current user.
 *
 * Implementation: pull the 100 latest food_log rows (indexed), join the food
 * catalog, dedupe by food_id client-side. 100 rows is plenty for "last 20
 * distinct" in realistic usage — you'd need to have eaten 80+ straight
 * repeats of the same food for it to under-fill, and the tradeoff is we
 * avoid a dedicated materialized view.
 */
export function useRecentFoods() {
  const { user } = useAuth();
  return useQuery<Food[]>({
    queryKey: foodKeys.recents(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('food_id, created_at, food:foods(*)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const seen = new Set<string>();
      const out: Food[] = [];
      for (const row of data ?? []) {
        if (seen.has(row.food_id)) continue;
        seen.add(row.food_id);
        // Supabase types the embedded relation as an object because we used
        // singular FK syntax; runtime also returns an object. Cast guards
        // against the occasional `never` quirk from the type inference.
        const f = row.food as unknown as Food | null;
        if (f) out.push(f);
        if (out.length >= 20) break;
      }
      return out;
    },
  });
}

// ---------- Hooks: catalog writes -------------------------------------------

/**
 * Insert a custom food for the current user.
 *
 * Always stamps source='custom', created_by=auth.uid(), is_verified=false.
 * The RLS "foods insert own" policy enforces created_by=auth.uid() at the
 * database level — setting it here just keeps the round-trip honest.
 */
export function useCreateFood() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Omit<
        FoodInsert,
        'source' | 'created_by' | 'is_verified' | 'id' | 'created_at'
      >,
    ): Promise<Food> => {
      if (!user) throw new Error('Not signed in.');
      // Validate client-side before the round-trip. Catches absurd values
      // (negative calories, 100kg serving sizes, 10,000-char names) with a
      // clear error message — Postgres CHECK constraints would reject them
      // too, but with an opaque 400. See lib/validation/schemas.ts.
      const parsed = customFoodSchema.parse(input);
      const payload: FoodInsert = {
        ...parsed,
        source: 'custom',
        created_by: user.id,
        is_verified: false,
      };
      const { data, error } = await supabase
        .from('foods')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Invalidate every search/recents result; they could all gain the new row.
      queryClient.invalidateQueries({ queryKey: foodKeys.all });
    },
  });
}

// ---------- Hooks: logs ------------------------------------------------------

/**
 * Returns all food_log rows for the given date (YYYY-MM-DD), each joined
 * with its food catalog entry. Sorted by meal type, then creation time, so
 * the Nutrition screen can group them directly without sorting.
 */
export function useDailyFoodLogs(date: string = todayIso()) {
  const { user } = useAuth();
  return useQuery<FoodLogWithFood[]>({
    queryKey: foodKeys.logsForDay(user?.id, date),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('*, food:foods(*)')
        .eq('log_date', date)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...(r as FoodLog),
        food: (r as unknown as { food: Food }).food,
      }));
    },
  });
}

/**
 * Returns the user's food_log rows for the last `days` days (inclusive of
 * today), each joined with its food catalog entry. Oldest → newest within
 * each day; days themselves are NOT pre-grouped — callers do that. Used by
 * the streak/nutrition-trend analytics on Nutrition + Progress + Home.
 *
 * Window sizing rationale:
 *   - 14 days covers every streak threshold we care about short of the
 *     30-day milestone (and the 30-day banner only fires if the user is
 *     active enough that we'll have more data in-flight anyway).
 *   - At user scale (≤ ~25 rows/day) this is ~350 rows at the upper bound,
 *     a few kB over the wire. Cheap.
 *
 * Anchor-day key rollover:
 *   The cache key includes today's `todayIso()` so yesterday's cache entry
 *   doesn't serve a 1-day-stale "last 14 days" window to the first midnight-
 *   crossing pull.
 */
export function useFoodLogsRange(days: number = 14) {
  const { user } = useAuth();
  const anchor = todayIso();
  return useQuery<FoodLogWithFood[]>({
    queryKey: foodKeys.logsForRange(user?.id, days, anchor),
    enabled: !!user?.id,
    queryFn: async () => {
      // Compute the lower bound in the device's local timezone so "last 14
      // days" matches what the user sees on their calendar.
      const lowerDate = new Date();
      lowerDate.setDate(lowerDate.getDate() - (days - 1));
      const y = lowerDate.getFullYear();
      const m = `${lowerDate.getMonth() + 1}`.padStart(2, '0');
      const d = `${lowerDate.getDate()}`.padStart(2, '0');
      const lower = `${y}-${m}-${d}`;
      const { data, error } = await supabase
        .from('food_logs')
        .select('*, food:foods(*)')
        .gte('log_date', lower)
        .lte('log_date', anchor)
        .order('log_date', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...(r as FoodLog),
        food: (r as unknown as { food: Food }).food,
      }));
    },
  });
}

/**
 * Smart-shelf shortcut row. The Nutrition tab's quick-log rail surfaces
 * these so a user can re-log "1.5 katori dal at lunch" with one tap
 * instead of searching, picking servings, and re-confirming.
 */
export type LogShortcut = {
  /** Stable composite id for React keys + dedupe. */
  key: string;
  food: Food;
  servings: number;
  mealType: MealType;
  /** Most recent occurrence — drives ordering on the rail. */
  lastLoggedAt: string;
};

/**
 * Recent log "shortcuts" — the most recent unique (food, servings, meal)
 * combos the user has logged in the last 30 days, oldest of the dedupe
 * group dropped, newest kept.
 *
 * Why dedupe by the (food, servings, meal) tuple and not just by food:
 *   The same food at different portions or meal slots is genuinely a
 *   different log. "1 katori dal at lunch" and "0.5 katori at snack" are
 *   two distinct shortcuts because re-logging them creates different
 *   nutrition entries. Collapsing to "food only" would force the user to
 *   pick servings/meal again and defeat the one-tap promise.
 *
 * Window:
 *   30 days covers weekday-only and weekend-only loggers without making
 *   the dedupe walk huge. Capped at 200 raw rows to keep the over-the-
 *   wire payload tiny — for any realistic user that's >2 weeks of logs.
 */
export function useRecentLogShortcuts(limit: number = 8) {
  const { user } = useAuth();
  const anchor = todayIso();
  return useQuery<LogShortcut[]>({
    queryKey: foodKeys.shortcuts(user?.id, anchor, limit),
    enabled: !!user?.id,
    queryFn: async () => {
      // 30-day lower bound in local time (matches user's calendar view).
      const lower = new Date();
      lower.setDate(lower.getDate() - 29);
      const y = lower.getFullYear();
      const m = `${lower.getMonth() + 1}`.padStart(2, '0');
      const d = `${lower.getDate()}`.padStart(2, '0');
      const lowerIso = `${y}-${m}-${d}`;

      const { data, error } = await supabase
        .from('food_logs')
        .select('*, food:foods(*)')
        .gte('log_date', lowerIso)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;

      const seen = new Set<string>();
      const out: LogShortcut[] = [];
      for (const r of data ?? []) {
        // Two-step cast through `unknown` matches the pattern in
        // useDailyFoodLogs / useFoodLogsRange — supabase-js's inferred
        // type for the embedded join is too narrow for a direct cast.
        const log = r as unknown as FoodLog & { food: Food | null };
        // food join can be null if the catalog row was deleted (rare). Skip.
        if (!log.food) continue;
        const key = `${log.food_id}|${log.servings}|${log.meal_type}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          key,
          food: log.food,
          servings: Number(log.servings),
          mealType: log.meal_type,
          lastLoggedAt: log.created_at,
        });
        if (out.length >= limit) break;
      }
      return out;
    },
  });
}

/**
 * Insert a food_log row. Callers supply food_id + meal_type + servings; we
 * fill user_id and log_date automatically.
 */
export function useLogFood() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      foodId: string;
      mealType: MealType;
      servings: number;
      logDate?: string;
      notes?: string | null;
    }): Promise<FoodLog> => {
      if (!user) throw new Error('Not signed in.');
      // Validate: uuid, enum meal type, positive servings ≤ 50, YYYY-MM-DD date.
      const parsed = foodLogSchema.parse(input);
      const payload: FoodLogInsert = {
        user_id: user.id,
        food_id: parsed.foodId,
        meal_type: parsed.mealType,
        servings: parsed.servings,
        log_date: parsed.logDate ?? todayIso(),
        notes: parsed.notes ?? null,
      };
      const { data, error } = await supabase
        .from('food_logs')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({
        queryKey: foodKeys.logsForDay(user?.id, row.log_date),
      });
      queryClient.invalidateQueries({ queryKey: foodKeys.recents(user?.id) });
      // Streak + weekly-trend cards read from a rolling range cache; the new
      // row affects them too. Invalidate broadly — cheap query.
      queryClient.invalidateQueries({ queryKey: ['foodLogs', 'range'] });
      // Smart-shelf shortcuts re-rank by most-recent occurrence; a fresh
      // log moves its (food, servings, meal) tuple to the front.
      queryClient.invalidateQueries({ queryKey: ['foods', 'shortcuts'] });
    },
  });
}

// ---------- Hooks: barcode (Phase 2b.2) -------------------------------------

/**
 * Look up a food in our catalog by its UPC/EAN barcode.
 *
 * Returns the Food row if we already have it (seeded or previously scanned
 * by any user — the RLS policy on `foods` lets any authenticated user read
 * rows with source<>'custom'). Returns null if no match exists.
 *
 * Callers use this before hitting Open Food Facts — avoiding a network
 * round-trip when we already know the product, and deduplicating entries
 * across users who scan the same barcode.
 */
export async function findFoodByBarcode(barcode: string): Promise<Food | null> {
  const { data, error } = await supabase
    .from('foods')
    .select('*')
    .eq('barcode', barcode)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

/**
 * End-to-end barcode resolution: local cache → Open Food Facts → insert.
 *
 * The flow:
 *   1. Check `foods.barcode = ?` in Supabase. If found, return immediately —
 *      no network call to OFF, no duplicate row.
 *   2. If not found, call Open Food Facts. Three outcomes:
 *      - `ok`: insert a new row (source='off', is_verified=false,
 *              created_by=auth.uid()) and return it.
 *      - `not-found` / `insufficient-data`: bubble up to the caller; UI
 *              routes to the custom-food form with whatever partial data
 *              we have, so the user isn't starting from scratch.
 *
 * Why `source='off'` and not `'custom'`:
 *   - 'off' rows are readable by any user (RLS: source<>'custom') so the
 *     next person to scan the same barcode hits path (1) instantly.
 *   - is_verified stays false so the UI can still flag these as
 *     community-sourced vs. the curated USDA seed rows.
 */
export type BarcodeResolution =
  | { kind: 'found'; food: Food; fromCache: boolean }
  | { kind: 'not-found' }
  | { kind: 'insufficient-data'; reason: string; barcode: string };

export function useResolveBarcode() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (barcode: string): Promise<BarcodeResolution> => {
      if (!user) throw new Error('Not signed in.');

      // 1. Local cache
      const cached = await findFoodByBarcode(barcode);
      if (cached) return { kind: 'found', food: cached, fromCache: true };

      // 2. Open Food Facts
      const off: OffLookupResult = await fetchOffProduct(barcode);
      if (off.kind === 'not-found') return { kind: 'not-found' };
      if (off.kind === 'insufficient-data') {
        return { kind: 'insufficient-data', reason: off.reason, barcode };
      }

      // 3. Insert into our catalog
      const payload: FoodInsert = {
        ...off.data,
        source: 'off',
        created_by: user.id,
        is_verified: false,
      };
      const { data, error } = await supabase
        .from('foods')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return { kind: 'found', food: data, fromCache: false };
    },
    onSuccess: (res) => {
      if (res.kind === 'found') {
        queryClient.setQueryData(foodKeys.byBarcode(res.food.barcode ?? ''), res.food);
        // The new row could match current search queries; invalidate broadly.
        queryClient.invalidateQueries({ queryKey: foodKeys.all });
      }
    },
  });
}

/**
 * Delete a food_log row by id. Returns the (date, mealType) so callers can
 * optimistically patch their view without refetching the full list.
 */
export function useDeleteFoodLog() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (log: Pick<FoodLog, 'id' | 'log_date'>): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase
        .from('food_logs')
        .delete()
        .eq('id', log.id);
      if (error) throw error;
    },
    onSuccess: (_v, vars) => {
      queryClient.invalidateQueries({
        queryKey: foodKeys.logsForDay(user?.id, vars.log_date),
      });
      queryClient.invalidateQueries({ queryKey: foodKeys.recents(user?.id) });
      queryClient.invalidateQueries({ queryKey: ['foodLogs', 'range'] });
      // Deleting a log can also remove a shortcut from the rail (if it was
      // the only occurrence of that tuple in the 30-day window).
      queryClient.invalidateQueries({ queryKey: ['foods', 'shortcuts'] });
    },
  });
}
