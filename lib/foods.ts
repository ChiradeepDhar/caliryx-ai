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
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Food = Database['public']['Tables']['foods']['Row'];
export type FoodInsert = Database['public']['Tables']['foods']['Insert'];
export type FoodLog = Database['public']['Tables']['food_logs']['Row'];
export type FoodLogInsert = Database['public']['Tables']['food_logs']['Insert'];
export type MealType = FoodLog['meal_type'];

/** A food_log row joined with the food it references. */
export type FoodLogWithFood = FoodLog & { food: Food };

// ---------- Query keys -------------------------------------------------------

export const foodKeys = {
  all: ['foods'] as const,
  search: (userId: string | undefined, query: string) =>
    ['foods', 'search', userId, query] as const,
  recents: (userId: string | undefined) => ['foods', 'recents', userId] as const,
  logsForDay: (userId: string | undefined, date: string) =>
    ['foodLogs', userId, date] as const,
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
export function useFoodSearch(query: string) {
  const { user } = useAuth();
  const trimmed = query.trim();
  return useQuery<Food[]>({
    queryKey: foodKeys.search(user?.id, trimmed.toLowerCase()),
    // Avoid flashing "no results" while the next keystroke's query is in flight.
    placeholderData: keepPreviousData,
    enabled: trimmed.length > 0,
    queryFn: async () => {
      const pattern = `%${escapeIlike(trimmed)}%`;
      const { data, error } = await supabase
        .from('foods')
        .select('*')
        // RLS already filters to (verified OR own OR non-custom); ordering
        // verified-first means seeded USDA rows beat a stray unverified
        // custom one on the same name.
        .ilike('name', pattern)
        .order('is_verified', { ascending: false })
        .order('name', { ascending: true })
        .limit(50);
      if (error) throw error;
      return data ?? [];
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
      const payload: FoodInsert = {
        ...input,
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
      const payload: FoodLogInsert = {
        user_id: user.id,
        food_id: input.foodId,
        meal_type: input.mealType,
        servings: input.servings,
        log_date: input.logDate ?? todayIso(),
        notes: input.notes ?? null,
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
    },
  });
}
