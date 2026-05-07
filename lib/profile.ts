import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { QuestionOption } from '@/components/question-screen';
import { useAuth } from '@/lib/auth';
import {
  FASTING_MODE_DESCRIPTION,
  FASTING_MODE_LABEL,
} from '@/lib/fitness/fasting';
import { supabase } from '@/lib/supabase';
import { profileUpdateSchema } from '@/lib/validation/schemas';
import type {
  BiggestChallenge,
  CookingTime,
  CuisinePreference,
  Database,
  DietPreference,
  EatOutFrequency,
  FastingMode,
  MealsPerDay,
  Motivation,
  SleepHours,
  StressLevel,
  WorkoutFrequency,
} from '@/types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

const profileKey = (userId: string | undefined) => ['profile', userId] as const;

/** Fetches the current user's profile row. Returns `null` if no session. */
export function useProfile() {
  const { user } = useAuth();
  return useQuery<Profile | null>({
    queryKey: profileKey(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      // `enabled` above guarantees `user` is set before queryFn runs;
      // the non-null assertion is the contract React Query already enforces.
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Creates or updates the current user's profile row.
 *
 * We use upsert (not update) for two reasons:
 *   1. Idempotent: first-time onboarding creates the row; later edits update it.
 *   2. Resilient: if the `handle_new_user` trigger failed silently for this
 *      account (rare but possible — e.g. schema mismatch at sign-up), update()
 *      returns 0 rows and `.single()` throws "Cannot coerce the result to a
 *      single JSON object". Upsert avoids that class of bug entirely.
 */
export function useUpdateProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: ProfileUpdate): Promise<Profile> => {
      if (!user) throw new Error('Not signed in.');
      // Validate every field before sending. The schema is .strict() so
      // any unknown column name throws immediately instead of reaching
      // PostgREST, and every numeric has a realistic upper bound so fat-
      // finger entries don't silently persist.
      const parsed = profileUpdateSchema.parse(patch);
      const { data, error } = await supabase
        .from('profiles')
        .upsert({ id: user.id, ...parsed }, { onConflict: 'id' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (next) => {
      queryClient.setQueryData(profileKey(user?.id), next);
    },
  });
}

/**
 * Permanently deletes the current user's account and all associated data.
 *
 * Two-step flow:
 *
 *   1. Purge the user's files from the `progress-photos` Storage bucket
 *      using the Storage API. We must do this from the client because
 *      Supabase blocks direct writes to `storage.objects` (even from a
 *      SECURITY DEFINER SQL function) with:
 *        "Direct deletion from storage tables is not allowed.
 *         Use the Storage API instead."
 *      The caller's JWT satisfies the bucket's "progress_photos own delete"
 *      RLS policy, so no privilege escalation is needed.
 *
 *   2. Call the `delete_current_user` RPC (migration 0003 + 0004), which
 *      runs with SECURITY DEFINER and deletes the auth.users row. Every
 *      user-owned table has an ON DELETE CASCADE FK to auth.users(id), so a
 *      single `delete` purges profile, food_logs, workouts, measurements,
 *      progress_photos rows, etc. in one atomic transaction.
 *
 * After the RPC succeeds, the session is invalid server-side. Callers must
 * immediately call `signOut()` to drop the local SecureStore tokens.
 */
export function useDeleteAccount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      if (!user) throw new Error('Not signed in.');

      // ---- Step 1: storage cleanup ---------------------------------------
      // Best-effort: failures here are logged but do not block the account
      // deletion. Worst case, a handful of orphaned photos survive in the
      // bucket — not ideal, but far better than leaving an undeletable
      // account.
      //
      // Pagination subtlety: we DO NOT increment offset between pages.
      // Every `bucket.remove(paths)` shrinks the underlying collection, so
      // the "next page" is again the start of a smaller list. Incrementing
      // offset would skip past surviving files in any folder with > limit
      // photos — the loop would silently leave half the photos orphaned
      // for users at scale. Instead we keep reading from offset 0 and stop
      // when `list` returns either zero rows (drained) or fewer than the
      // limit (last page).
      try {
        const folder = user.id;
        const bucket = supabase.storage.from('progress-photos');
        const limit = 1000;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { data: files, error: listErr } = await bucket.list(folder, {
            limit,
          });
          if (listErr) throw listErr;
          if (!files || files.length === 0) break;
          const paths = files.map((f) => `${folder}/${f.name}`);
          const { error: removeErr } = await bucket.remove(paths);
          if (removeErr) throw removeErr;
          if (files.length < limit) break;
        }
      } catch (e) {
        // Non-fatal. Don't throw — proceed with auth-row deletion.
        // eslint-disable-next-line no-console
        console.warn('[deleteAccount] storage cleanup failed:', e);
      }

      // ---- Step 2: delete the auth row (cascades through the DB) ---------
      const { error } = await supabase.rpc('delete_current_user');
      if (error) throw error;
    },
    onSuccess: () => {
      // Wipe the whole cache — every keyed query belongs to a user that no
      // longer exists.
      queryClient.clear();
    },
  });
}

/** Convenience: whether the profile is present and onboarding is complete. */
export function isOnboarded(profile: Profile | null | undefined): boolean {
  return !!profile?.onboarding_completed_at;
}

// ---------------------------------------------------------------------------
// Profile-tab Q&A backfill registry (Phase 2b.6 — feature C)
//
// Existing accounts whose `onboarding_completed_at` was set BEFORE migrations
// 0008 + 0009 landed never saw the diet / motivation / 8 expanded Q&A
// screens, so those columns are NULL on their profile rows. The Profile tab
// surfaces a "Complete profile" entry that lets them fill these in any time.
//
// The single source of truth lives here so the edit-field screen, the
// completeness banner, and the field-list screen all read from the same
// registry. Each entry mirrors the matching onboarding screen — same option
// emoji + label + description — so the experience is identical to the
// onboarding card-pickers a new user sees.
// ---------------------------------------------------------------------------

/** Profile column names that participate in the Q&A backfill flow. */
export type ExpandedProfileFieldKey =
  | 'diet_preference'
  | 'motivation'
  | 'meals_per_day'
  | 'cuisine_preference'
  | 'cooking_time'
  | 'eat_out_frequency'
  | 'workout_frequency'
  | 'sleep_hours'
  | 'stress_level'
  | 'biggest_challenge';

/**
 * Optional / opt-in profile fields routed through the same edit-field screen
 * but NOT counted toward profile-completeness. Fasting is a personal choice;
 * a user who explicitly turns it off shouldn't drag their completeness pct
 * down.
 */
export type ExtraProfileFieldKey = 'fasting_mode';

/** Any field key the edit-field screen can resolve. */
export type AnyProfileFieldKey = ExpandedProfileFieldKey | ExtraProfileFieldKey;

/**
 * One registry entry per editable Q&A column. `options` is typed as
 * `QuestionOption<string>[]` because each field has a different enum value
 * type and we union them under a single generic array. The runtime values
 * still pass through `profileUpdateSchema` in `useUpdateProfile`, which
 * enforces the per-column enum — so an invalid value would be caught before
 * the Supabase call.
 */
export type ExpandedProfileField = {
  key: ExpandedProfileFieldKey;
  /** Short label shown in the field list (e.g. "Diet"). */
  label: string;
  /** Emoji icon shown in the field list and as a visual cue. */
  emoji: string;
  /** Full prompt shown at the top of the edit screen. */
  prompt: string;
  /** Sub-prompt under the title on the edit screen. */
  subtitle: string;
  /** The picker options — same shape used by `<QuestionScreen>`. */
  options: QuestionOption<string>[];
};

const DIET_OPTIONS: QuestionOption<DietPreference>[] = [
  { value: 'veg', emoji: '🥬', label: 'Vegetarian', description: 'Plant + dairy. No eggs, fish, or meat.' },
  { value: 'eggetarian', emoji: '🥚', label: 'Eggetarian', description: 'Vegetarian + eggs.' },
  { value: 'pescetarian', emoji: '🐟', label: 'Eat fish', description: 'Vegetarian + eggs + seafood.' },
  { value: 'non_veg', emoji: '🍗', label: 'Non-vegetarian', description: 'Everything — chicken, mutton, fish, eggs.' },
];

const MOTIVATION_OPTIONS: QuestionOption<Motivation>[] = [
  { value: 'lose_weight', emoji: '⚖️', label: 'Lose weight', description: 'Drop fat, see the scale move' },
  { value: 'build_muscle', emoji: '💪', label: 'Build muscle', description: 'Get stronger, add lean mass' },
  { value: 'eat_healthier', emoji: '🥗', label: 'Eat healthier', description: 'Better food choices, more veg' },
  { value: 'track_macros', emoji: '🎯', label: 'Track macros', description: 'Hit protein / carbs / fat targets' },
  { value: 'sports_performance', emoji: '🏃', label: 'Sports performance', description: 'Fuel training and recovery' },
  { value: 'manage_condition', emoji: '🩺', label: 'Manage a condition', description: 'Diabetes, PCOS, BP, cholesterol' },
  { value: 'just_curious', emoji: '🤔', label: 'Just curious', description: 'Wanted to see what I eat' },
];

const MEALS_PER_DAY_OPTIONS: QuestionOption<MealsPerDay>[] = [
  { value: '2', emoji: '🍽️', label: '2 meals a day', description: 'Skip breakfast or dinner' },
  { value: '3', emoji: '🍽️', label: '3 meals a day', description: 'Classic breakfast / lunch / dinner' },
  { value: '4', emoji: '🍽️', label: '4 meals a day', description: 'Three meals + an evening snack' },
  { value: '5_plus', emoji: '🍽️', label: '5 or more', description: 'Frequent small meals' },
  { value: 'irregular', emoji: '🤷', label: 'Irregular', description: 'Depends on the day' },
];

const CUISINE_OPTIONS: QuestionOption<CuisinePreference>[] = [
  { value: 'north_indian', emoji: '🫓', label: 'North Indian', description: 'Roti, dal, sabzi, parathas' },
  { value: 'south_indian', emoji: '🥥', label: 'South Indian', description: 'Idli, dosa, sambar, rasam' },
  { value: 'east_indian', emoji: '🐟', label: 'East Indian', description: 'Bengali, Assamese, Odia' },
  { value: 'west_indian', emoji: '🌶️', label: 'West Indian', description: 'Gujarati, Maharashtrian, Goan' },
  { value: 'pan_indian', emoji: '🍛', label: 'A bit of everything', description: 'No strong regional lean' },
  { value: 'international', emoji: '🍝', label: 'International', description: 'Continental, Asian, Middle-Eastern' },
  { value: 'no_preference', emoji: '🤷', label: 'No preference', description: 'Just show me anything' },
];

const COOKING_TIME_OPTIONS: QuestionOption<CookingTime>[] = [
  { value: 'under_15', emoji: '⚡', label: 'Under 15 minutes', description: 'I want it fast' },
  { value: '15_30', emoji: '⏱️', label: '15–30 minutes', description: 'Quick weekday dinners' },
  { value: '30_60', emoji: '🍳', label: '30–60 minutes', description: 'I enjoy the process' },
  { value: 'love_cooking', emoji: '👨‍🍳', label: 'I love cooking', description: "Give me the recipe — I'll take my time" },
  { value: 'dont_cook', emoji: '🥡', label: "I don't really cook", description: 'Mostly order in or home meals are cooked for me' },
];

const EAT_OUT_OPTIONS: QuestionOption<EatOutFrequency>[] = [
  { value: 'rarely', emoji: '🏠', label: 'Rarely', description: 'Almost all home food' },
  { value: 'weekly', emoji: '📅', label: 'About once a week', description: 'An occasional treat' },
  { value: 'multiple_weekly', emoji: '🍽️', label: '2–3 times a week', description: 'Regular outings / deliveries' },
  { value: 'daily', emoji: '🛵', label: 'Most days', description: 'Restaurant / delivery is my default' },
];

const WORKOUT_FREQ_OPTIONS: QuestionOption<WorkoutFrequency>[] = [
  { value: 'none', emoji: '😌', label: "I don't really work out", description: "And that's fine" },
  { value: '1_2', emoji: '🚶', label: '1–2 times a week', description: 'Walks, occasional gym' },
  { value: '3_4', emoji: '🏋️', label: '3–4 times a week', description: 'Consistent routine' },
  { value: '5_plus', emoji: '🔥', label: '5+ times a week', description: 'Serious training load' },
];

const SLEEP_OPTIONS: QuestionOption<SleepHours>[] = [
  { value: 'under_6', emoji: '😵', label: 'Less than 6 hours', description: 'Running on fumes' },
  { value: '6_7', emoji: '😴', label: '6–7 hours', description: 'Could use a bit more' },
  { value: '7_8', emoji: '🙂', label: '7–8 hours', description: 'Solid range' },
  { value: '8_plus', emoji: '🌙', label: '8+ hours', description: 'Well rested' },
];

const STRESS_OPTIONS: QuestionOption<StressLevel>[] = [
  { value: 'low', emoji: '😌', label: 'Pretty chill', description: 'Life feels in balance' },
  { value: 'moderate', emoji: '🙂', label: 'Moderate', description: 'Usual ups and downs' },
  { value: 'high', emoji: '😰', label: 'High', description: 'Work, family, lots going on' },
  { value: 'very_high', emoji: '🥵', label: 'Very high', description: "I'm stretched thin" },
];

const CHALLENGE_OPTIONS: QuestionOption<BiggestChallenge>[] = [
  { value: 'snacking', emoji: '🍿', label: 'Snacking', description: 'Mindless munching between meals' },
  { value: 'portion_control', emoji: '🍛', label: 'Portion control', description: 'I eat right but too much of it' },
  { value: 'emotional_eating', emoji: '😔', label: 'Emotional eating', description: 'Food calms me down' },
  { value: 'eating_out', emoji: '🛵', label: 'Eating out a lot', description: 'Hard to eat well at restaurants' },
  { value: 'no_time_to_cook', emoji: '⏰', label: 'No time to cook', description: 'Quick options pull me off plan' },
  { value: 'inconsistency', emoji: '🔁', label: 'Being consistent', description: 'Start strong, lose steam' },
  { value: 'lack_of_knowledge', emoji: '🤔', label: "I don't know what to eat", description: 'Conflicting advice everywhere' },
];

/**
 * Fasting protocol options. Built from the labels + descriptions in
 * `lib/fitness/fasting.ts` so all copy lives in one place. Order matches
 * "off → least → most aggressive" so the picker reads naturally.
 */
const FASTING_OPTIONS: QuestionOption<FastingMode>[] = [
  { value: 'none', emoji: '🚫', label: FASTING_MODE_LABEL.none, description: FASTING_MODE_DESCRIPTION.none },
  { value: '16_8', emoji: '🌅', label: FASTING_MODE_LABEL['16_8'], description: FASTING_MODE_DESCRIPTION['16_8'] },
  { value: '18_6', emoji: '🌄', label: FASTING_MODE_LABEL['18_6'], description: FASTING_MODE_DESCRIPTION['18_6'] },
  { value: '20_4', emoji: '🌇', label: FASTING_MODE_LABEL['20_4'], description: FASTING_MODE_DESCRIPTION['20_4'] },
  { value: 'omad', emoji: '🌙', label: FASTING_MODE_LABEL.omad, description: FASTING_MODE_DESCRIPTION.omad },
];

/** Ordered registry — preserves the same flow order as onboarding. */
export const EXPANDED_PROFILE_FIELDS: readonly ExpandedProfileField[] = [
  {
    key: 'diet_preference',
    label: 'Diet',
    emoji: '🥬',
    prompt: 'What do you eat?',
    subtitle: "We'll show foods that match your diet first.",
    options: DIET_OPTIONS,
  },
  {
    key: 'motivation',
    label: 'Goal motivation',
    emoji: '🎯',
    prompt: 'What brought you here?',
    subtitle: 'We tailor the home screen around this.',
    options: MOTIVATION_OPTIONS,
  },
  {
    key: 'meals_per_day',
    label: 'Meals per day',
    emoji: '🍽️',
    prompt: 'How many meals a day?',
    subtitle: 'Helps us pace your calorie targets across the day.',
    options: MEALS_PER_DAY_OPTIONS,
  },
  {
    key: 'cuisine_preference',
    label: 'Cuisine',
    emoji: '🍛',
    prompt: 'Which cuisine do you eat most?',
    subtitle: "We'll put those foods at the top of your search.",
    options: CUISINE_OPTIONS,
  },
  {
    key: 'cooking_time',
    label: 'Cooking time',
    emoji: '⏱️',
    prompt: 'How much time do you spend cooking?',
    subtitle: 'Recipe suggestions will match the time you have.',
    options: COOKING_TIME_OPTIONS,
  },
  {
    key: 'eat_out_frequency',
    label: 'Eating out',
    emoji: '🛵',
    prompt: 'How often do you eat out or order in?',
    subtitle: 'No judgement — this helps us set realistic targets.',
    options: EAT_OUT_OPTIONS,
  },
  {
    key: 'workout_frequency',
    label: 'Workout cadence',
    emoji: '🏋️',
    prompt: 'How often do you work out?',
    subtitle: 'Any movement counts — yoga, gym, running, sport.',
    options: WORKOUT_FREQ_OPTIONS,
  },
  {
    key: 'sleep_hours',
    label: 'Sleep',
    emoji: '😴',
    prompt: "How's your sleep on an average night?",
    subtitle: 'Sleep quietly runs half the weight-loss equation.',
    options: SLEEP_OPTIONS,
  },
  {
    key: 'stress_level',
    label: 'Stress',
    emoji: '🥵',
    prompt: 'How stressed do you usually feel?',
    subtitle: "We'll keep targets realistic for where you are.",
    options: STRESS_OPTIONS,
  },
  {
    key: 'biggest_challenge',
    label: 'Biggest challenge',
    emoji: '🔁',
    prompt: "What's your biggest challenge?",
    subtitle: "We'll focus your home screen around this.",
    options: CHALLENGE_OPTIONS,
  },
];

/**
 * Same shape as `ExpandedProfileField` but with a wider key type. Used for
 * extras like `fasting_mode` that are editable but not counted toward
 * completeness.
 */
export type AnyProfileField = Omit<ExpandedProfileField, 'key'> & {
  key: AnyProfileFieldKey;
};

/**
 * Extras: editable through the same screen but excluded from completeness.
 * Currently just the fasting protocol picker.
 */
export const EXTRA_PROFILE_FIELDS: readonly AnyProfileField[] = [
  {
    key: 'fasting_mode',
    label: 'Fasting protocol',
    emoji: '⏳',
    prompt: 'Are you intermittent fasting?',
    subtitle: "We'll show your eating window on the Nutrition tab and skip the 'haven't logged' nudge during fast blocks.",
    options: FASTING_OPTIONS,
  },
];

/**
 * Lookup by key — returns null for unknown keys (e.g. bad URL param).
 * Resolves both core Q&A fields and "extras" like `fasting_mode` so the
 * generic edit-field screen can drive every picker.
 */
export function getExpandedProfileField(
  key: string | undefined,
): AnyProfileField | null {
  if (!key) return null;
  const core = EXPANDED_PROFILE_FIELDS.find((f) => f.key === key);
  if (core) return core;
  return EXTRA_PROFILE_FIELDS.find((f) => f.key === key) ?? null;
}

/**
 * Pick the option `label` for the field's current value. Returns null when
 * the column is null OR when the stored value somehow falls outside the
 * registry (defensive — should never happen if the DB CHECK enums match).
 */
export function getExpandedProfileFieldLabel(
  profile: Profile | null | undefined,
  key: ExpandedProfileFieldKey,
): string | null {
  if (!profile) return null;
  const value = profile[key];
  if (value == null) return null;
  const field = EXPANDED_PROFILE_FIELDS.find((f) => f.key === key);
  if (!field) return null;
  return field.options.find((opt) => opt.value === value)?.label ?? null;
}

/**
 * Profile-completeness summary, used by the Home + Profile tab banners and
 * by the field-list header. Cheap — recomputes from the already-cached
 * `useProfile` query, no extra network round-trip.
 */
export function useProfileCompleteness() {
  const { data: profile } = useProfile();
  const total = EXPANDED_PROFILE_FIELDS.length;
  if (!profile) {
    return { profile: null, filled: 0, total, missing: [] as ExpandedProfileFieldKey[], pct: 0 };
  }
  const missing: ExpandedProfileFieldKey[] = [];
  for (const field of EXPANDED_PROFILE_FIELDS) {
    if (profile[field.key] == null) missing.push(field.key);
  }
  const filled = total - missing.length;
  const pct = total === 0 ? 0 : Math.round((filled / total) * 100);
  return { profile, filled, total, missing, pct };
}
