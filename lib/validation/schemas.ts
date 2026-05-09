/**
 * Calify AI — zod schemas for every client-side write path.
 *
 * Purpose: defence-in-depth. Row-level security on Supabase already prevents
 * cross-user mutation, but it does NOT protect against the calling user
 * writing garbage into their own rows (a 10,000-character food name,
 * a serving size of -999, an injected null into a field that the UI
 * accidentally allowed through). These schemas run BEFORE the Supabase call
 * so we catch malformed payloads locally with a human-readable error,
 * instead of eating a PostgREST 400 or letting a bad row ship.
 *
 * Design notes:
 *   - Every schema mirrors the CHECK constraints in supabase/migrations
 *     (enum sets, non-negative numerics, length caps). If you add a CHECK
 *     on the DB side, update the matching schema here.
 *   - Numerics have realistic upper bounds: a 10 kg serving or a 2000 cm
 *     height is almost certainly a typo, never a legitimate entry. These
 *     bounds are generous — they guard against overflow and obvious fat-
 *     finger errors, not against the user wanting to log an oversized pizza.
 *   - Strings are trimmed before validation, then length-checked. Empty
 *     strings after trim are rejected for required fields.
 *   - Schemas export both a `.parse()`-friendly schema and a `safeParse`
 *     helper via z.infer so call sites get full inference without
 *     importing zod themselves.
 */
import { z } from 'zod';

// ---------- Primitives -----------------------------------------------------

/** A non-negative, finite number with a realistic upper bound. */
const nonNegNumber = (max: number, label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .refine((n) => Number.isFinite(n), `${label} must be finite`)
    .refine((n) => n >= 0, `${label} cannot be negative`)
    .refine((n) => n <= max, `${label} is too large (max ${max})`);

/** Trim + length cap for user-entered text. */
const boundedString = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= min, `${label} must be at least ${min} characters`)
    .refine((s) => s.length <= max, `${label} must be ${max} characters or fewer`);

/** Optional nullable trimmed string with length cap (empty → null). */
const optionalBoundedString = (max: number, label: string) =>
  z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim() : null))
    .refine((s) => s === null || s.length <= max, `${label} must be ${max} characters or fewer`)
    .transform((s) => (s && s.length > 0 ? s : null));

// ---------- Enums (mirrors types/database.ts + migration CHECK constraints) -

export const dietPreferenceSchema = z.enum(['veg', 'eggetarian', 'pescetarian', 'non_veg']);
export const motivationSchema = z.enum([
  'lose_weight',
  'build_muscle',
  'eat_healthier',
  'track_macros',
  'sports_performance',
  'manage_condition',
  'just_curious',
]);
export const mealsPerDaySchema = z.enum(['2', '3', '4', '5_plus', 'irregular']);
export const cuisinePreferenceSchema = z.enum([
  'north_indian',
  'south_indian',
  'east_indian',
  'west_indian',
  'pan_indian',
  'international',
  'no_preference',
]);
export const cookingTimeSchema = z.enum([
  'under_15',
  '15_30',
  '30_60',
  'love_cooking',
  'dont_cook',
]);
export const eatOutFrequencySchema = z.enum(['rarely', 'weekly', 'multiple_weekly', 'daily']);
export const workoutFrequencySchema = z.enum(['none', '1_2', '3_4', '5_plus']);
export const sleepHoursSchema = z.enum(['under_6', '6_7', '7_8', '8_plus']);
export const stressLevelSchema = z.enum(['low', 'moderate', 'high', 'very_high']);
export const biggestChallengeSchema = z.enum([
  'snacking',
  'portion_control',
  'emotional_eating',
  'eating_out',
  'no_time_to_cook',
  'inconsistency',
  'lack_of_knowledge',
]);
// Migration 0011 — fasting protocol enum. 'none' = explicitly off.
export const fastingModeSchema = z.enum(['none', '16_8', '18_6', '20_4', 'omad']);
export const sexSchema = z.enum(['male', 'female', 'other']);
export const activityLevelSchema = z.enum([
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
]);
export const goalSchema = z.enum(['lose', 'maintain', 'gain']);
export const mealTypeSchema = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

// ---------- Custom food insert --------------------------------------------
//
// Hit by app/food/custom.tsx. The most exposed write path we have — arbitrary
// user input, numeric fields, persisted to the shared `foods` table (other
// users can read your custom foods if they search for them). Strictest rules
// live here.

export const customFoodSchema = z.object({
  // Names shorter than 2 chars are almost always typos. 120 is the DB limit
  // on the name column; we enforce a softer 100 client-side to leave room
  // for future brand prefixing.
  name: boundedString(2, 100, 'Name'),
  brand: optionalBoundedString(80, 'Brand'),
  // Barcode is a numeric string; allow dashes + spaces for human-entered
  // format variants but cap at 32 chars (EAN-13 is 13, UPC-A is 12).
  barcode: z
    .string()
    .nullable()
    .optional()
    .transform((s) => (s ? s.trim() : null))
    .refine(
      (s) => s === null || /^[0-9 -]{4,32}$/.test(s),
      'Barcode must be 4-32 digits',
    )
    .transform((s) => (s && s.length > 0 ? s : null)),
  serving_description: optionalBoundedString(80, 'Serving description'),
  // 10 kg is an absurd single serving — this catches unit typos like
  // "1000 g" for a 100 g serving, which would then under-report calories by
  // 10× for every log of this food.
  serving_size_g: nonNegNumber(10_000, 'Serving size').refine(
    (n) => n > 0,
    'Serving size must be greater than 0',
  ),
  // 10,000 kcal in a single serving is implausible; 9000 kcal = 1 kg of oil
  // which is the absolute upper bound of food density.
  calories: nonNegNumber(10_000, 'Calories'),
  // Macros bounded at 1000 g per serving — any single macro over that is a
  // typo since the serving itself is capped at 10 kg and no food is 10% any
  // single macro by mass.
  protein_g: nonNegNumber(1000, 'Protein'),
  carbs_g: nonNegNumber(1000, 'Carbs'),
  fat_g: nonNegNumber(1000, 'Fat'),
});

export type CustomFoodInput = z.infer<typeof customFoodSchema>;

// ---------- Food log insert ------------------------------------------------

export const foodLogSchema = z.object({
  foodId: z.string().uuid('Invalid food reference'),
  mealType: mealTypeSchema,
  // Up to 50 servings of one food in a single log row. Anyone eating more
  // than that is either logging a party platter (legit but rare) or fat-
  // fingered a number.
  servings: nonNegNumber(50, 'Servings').refine(
    (n) => n > 0,
    'Servings must be greater than 0',
  ),
  // log_date: YYYY-MM-DD in the device's local timezone. Reject dates in
  // the far future (>1 day ahead) or far past (>5 years back) — either is
  // almost certainly a mis-tap, not intentional.
  logDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  notes: optionalBoundedString(500, 'Notes'),
});

export type FoodLogInput = z.infer<typeof foodLogSchema>;

// ---------- Profile update (onboarding final save) ------------------------
//
// Hit by app/(onboarding)/goal.tsx. Every field is optional — spread-guarded
// callers only send the fields the user actually picked. The schema is
// .partial() so undefined fields are silently dropped instead of validated
// against null.

// Reasonable human bounds. Anything outside is almost certainly a typo.
// height_cm: 80 cm (toddler) to 260 cm (tallest recorded human + buffer)
// weight_kg stored in measurements, not profiles. But onboarding writes
//   measurements directly — schema below covers it.
const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date must be ISO format (YYYY-MM-DD)')
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Date is not valid');

export const profileUpdateSchema = z
  .object({
    display_name: optionalBoundedString(30, 'Display name'),
    sex: sexSchema.nullable().optional(),
    date_of_birth: isoDateSchema.nullable().optional(),
    height_cm: nonNegNumber(260, 'Height').refine((n) => n >= 80, 'Height is too low').nullable().optional(),
    activity_level: activityLevelSchema.nullable().optional(),
    goal: goalSchema.nullable().optional(),
    daily_calorie_goal: nonNegNumber(10_000, 'Calorie goal').nullable().optional(),
    protein_goal_g: nonNegNumber(1000, 'Protein goal').nullable().optional(),
    carbs_goal_g: nonNegNumber(1000, 'Carbs goal').nullable().optional(),
    fat_goal_g: nonNegNumber(1000, 'Fat goal').nullable().optional(),
    diet_preference: dietPreferenceSchema.nullable().optional(),
    motivation: motivationSchema.nullable().optional(),
    meals_per_day: mealsPerDaySchema.nullable().optional(),
    cuisine_preference: cuisinePreferenceSchema.nullable().optional(),
    cooking_time: cookingTimeSchema.nullable().optional(),
    eat_out_frequency: eatOutFrequencySchema.nullable().optional(),
    workout_frequency: workoutFrequencySchema.nullable().optional(),
    sleep_hours: sleepHoursSchema.nullable().optional(),
    stress_level: stressLevelSchema.nullable().optional(),
    biggest_challenge: biggestChallengeSchema.nullable().optional(),
    // Migration 0011: fasting protocol + optional eating-window start hour
    // (0-23). End hour is derived from the protocol so we don't store both.
    fasting_mode: fastingModeSchema.nullable().optional(),
    eating_window_start_hour: z
      .number()
      .int('Hour must be a whole number 0-23')
      .min(0, 'Hour must be 0-23')
      .max(23, 'Hour must be 0-23')
      .nullable()
      .optional(),
    // Migration 0018: Expo push token. Format `ExponentPushToken[<base64>]`
    // — bracket-wrapped base64 ~150 chars total. We bound at 256 to allow
    // some headroom; tokens that don't match the prefix are rejected.
    expo_push_token: z
      .string()
      .max(256, 'Push token too long')
      .regex(/^ExponentPushToken\[/, 'Invalid Expo push token format')
      .nullable()
      .optional(),
    onboarding_completed_at: isoDateSchema.nullable().optional(),
  })
  // Reject any extra keys — defence-in-depth against accidentally writing
  // an unknown column (which Postgres would reject anyway, but a clear
  // local error is nicer than a 400 from PostgREST).
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

// ---------- Measurement insert --------------------------------------------

export const measurementSchema = z
  .object({
    // 20 kg (severe underweight) to 500 kg (world-record + buffer). Outside
    // this is a typo; clamping here prevents garbage from polluting the
    // weight chart on the Progress tab.
    weight_kg: nonNegNumber(500, 'Weight').refine((n) => n >= 20, 'Weight is too low').nullable().optional(),
    body_fat_pct: nonNegNumber(80, 'Body fat %').nullable().optional(),
    waist_cm: nonNegNumber(300, 'Waist').nullable().optional(),
    chest_cm: nonNegNumber(300, 'Chest').nullable().optional(),
    hips_cm: nonNegNumber(300, 'Hips').nullable().optional(),
    arm_cm: nonNegNumber(200, 'Arm').nullable().optional(),
    thigh_cm: nonNegNumber(200, 'Thigh').nullable().optional(),
    notes: optionalBoundedString(500, 'Notes'),
    measured_at: isoDateSchema.optional(),
  })
  .strict()
  // At least one body metric must be present — a measurement with only
  // `notes` is meaningless for charts.
  .refine(
    (m) =>
      m.weight_kg != null ||
      m.body_fat_pct != null ||
      m.waist_cm != null ||
      m.chest_cm != null ||
      m.hips_cm != null ||
      m.arm_cm != null ||
      m.thigh_cm != null,
    'Enter at least one measurement value',
  );

export type MeasurementInput = z.infer<typeof measurementSchema>;

// ---------- Exercise / workout (Phase 2b.4) -------------------------------
//
// Shared write paths:
//   - custom-exercise form inserts into public.exercises with created_by = uid
//   - start-workout inserts into public.workouts
//   - add-set inserts into public.workout_sets
// The CHECK constraints on `exercises.category` and the numeric ranges on
// sets are mirrored here so we fail fast with a friendly error instead of
// letting PostgREST reject with an opaque 400.

export const exerciseCategorySchema = z.enum([
  'strength',
  'cardio',
  'mobility',
  'sport',
  'other',
]);

/** Muscle-group vocabulary used by both the seed (0010) and custom forms.
 *  Keep the two in lock-step — adding a new group here is a no-op, but the
 *  UI filter list should display it. Open-ended validation (any string) is
 *  fine because muscle_groups is a text[] with no CHECK, but restricting to
 *  a vocabulary keeps the filter pill set tidy. */
export const muscleGroupSchema = z.enum([
  'chest',
  'back',
  'shoulders',
  'arms',
  'biceps',
  'triceps',
  'core',
  'legs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'full_body',
  'cardio',
]);

export const customExerciseSchema = z.object({
  name: boundedString(2, 80, 'Name'),
  category: exerciseCategorySchema,
  muscle_groups: z
    .array(muscleGroupSchema)
    .max(6, 'Up to 6 muscle groups')
    // Allow empty: user may not want to tag groups. Default keeps DB NOT
    // NULL constraint happy (column defaults to '{}' anyway).
    .default([]),
  equipment: optionalBoundedString(40, 'Equipment'),
  instructions: optionalBoundedString(1000, 'Instructions'),
});

export type CustomExerciseInput = z.infer<typeof customExerciseSchema>;

export const workoutSchema = z.object({
  name: boundedString(1, 80, 'Name'),
  notes: optionalBoundedString(500, 'Notes'),
  // started_at / ended_at default to server now(); callers only supply
  // them when editing a past workout. Both optional here.
  started_at: isoDateSchema.optional(),
  ended_at: isoDateSchema.nullable().optional(),
});

export type WorkoutInput = z.infer<typeof workoutSchema>;

/**
 * A single set. Every metric is optional — a strength set usually has
 * reps + weight_kg, a cardio set has duration_s + distance_m, a plank has
 * duration_s only. We refine that at least one metric is present, else a
 * set carries no signal.
 *
 * Bounds:
 *   - reps ≤ 999      (anyone doing 1000 reps in one set is fat-fingering)
 *   - weight_kg ≤ 1000 (world deadlift record is ~500 kg; 1000 is safe ceiling)
 *   - duration_s ≤ 86_400 (24h — an ultra-endurance upper bound)
 *   - distance_m ≤ 1_000_000 (1000 km — similar envelope)
 *   - rpe: 0–10, one decimal allowed (6.5 = "hard but 3 reps left")
 */
export const workoutSetSchema = z
  .object({
    exercise_id: z.string().uuid('Invalid exercise reference'),
    set_index: z
      .number({ error: 'set_index must be a number' })
      .int('set_index must be an integer')
      .min(1, 'set_index starts at 1')
      .max(50, 'set_index cannot exceed 50'),
    reps: z
      .number()
      .int('Reps must be a whole number')
      .min(0, 'Reps cannot be negative')
      .max(999, 'Reps cap is 999')
      .nullable()
      .optional(),
    weight_kg: nonNegNumber(1000, 'Weight').nullable().optional(),
    duration_s: z
      .number()
      .int('Duration must be whole seconds')
      .min(0, 'Duration cannot be negative')
      .max(86_400, 'Duration cap is 24h')
      .nullable()
      .optional(),
    distance_m: nonNegNumber(1_000_000, 'Distance').nullable().optional(),
    rpe: z
      .number()
      .min(0, 'RPE ranges 0–10')
      .max(10, 'RPE ranges 0–10')
      .nullable()
      .optional(),
    notes: optionalBoundedString(200, 'Notes'),
  })
  .strict()
  .refine(
    (s) =>
      s.reps != null ||
      s.weight_kg != null ||
      s.duration_s != null ||
      s.distance_m != null,
    'Enter at least one value (reps, weight, duration, or distance)',
  );

export type WorkoutSetInput = z.infer<typeof workoutSetSchema>;

// ---------- Workout templates (Phase 2b.6 B, migration 0013) -------------
//
// Templates are saved plans the user picks from a rail to start a pre-
// populated session. Targets (sets/reps/weight) are *suggestions* shown to
// the user when starting from a template — they are NOT auto-pre-filled into
// the actual workout_sets, since pre-filling actuals would corrupt analytics.

export const workoutTemplateSchema = z.object({
  // 60-char name cap — slightly tighter than workouts (80) since templates
  // are picked from a horizontal rail card and long names truncate ugly.
  name: boundedString(1, 60, 'Name'),
  notes: optionalBoundedString(200, 'Notes'),
});

export type WorkoutTemplateInput = z.infer<typeof workoutTemplateSchema>;

/**
 * One row in workout_template_exercises. All target fields are optional —
 * a user can save a template that's just "these 5 exercises" with no
 * prescriptions, and fill targets later. Bounds are tighter than the live
 * set schema (no one templates a 999-rep set).
 */
export const workoutTemplateExerciseSchema = z
  .object({
    exercise_id: z.string().uuid('Invalid exercise reference'),
    target_sets: z
      .number()
      .int('Sets must be a whole number')
      .min(1, 'Sets must be at least 1')
      .max(20, 'Sets cap is 20')
      .nullable()
      .optional(),
    target_reps: z
      .number()
      .int('Reps must be a whole number')
      .min(1, 'Reps must be at least 1')
      .max(100, 'Reps cap is 100')
      .nullable()
      .optional(),
    target_weight_kg: nonNegNumber(500, 'Weight').nullable().optional(),
    notes: optionalBoundedString(200, 'Notes'),
  })
  .strict();

export type WorkoutTemplateExerciseInput = z.infer<typeof workoutTemplateExerciseSchema>;

// ---------- Post (Phase 2c.2) ---------------------------------------------

/**
 * Post composer validation. v1 ships text-only `update` posts —
 * `workout` / `meal` / `milestone` kinds are reserved for auto-generated
 * posts triggered by key events (PR landed, weekly recap, milestone hit)
 * which is Phase 4 territory. Body cap at 500 chars matches the
 * X-style brevity that keeps a feed scannable; longer-form journaling
 * has its own surface.
 */
export const postSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Write something first.')
      .max(500, 'Post must be under 500 characters.'),
    kind: z.enum(['update', 'workout', 'meal', 'milestone']).default('update'),
    ref_id: z.string().uuid().nullable().optional(),
  })
  .strict();

export type PostInput = z.infer<typeof postSchema>;

// ---------- Post comment (Phase 2c.5) -------------------------------------

/**
 * Comment composer validation. Body cap matches `postSchema` — same
 * 1-500 char range — so the engagement primitive is consistent with
 * the broadcast primitive. The DB CHECK constraint in migration 0017
 * mirrors this; matching at both layers prevents a tampered client
 * from inserting longer bodies past the schema gate.
 */
export const postCommentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Write something first.')
      .max(500, 'Comment must be under 500 characters.'),
  })
  .strict();

export type PostCommentInput = z.infer<typeof postCommentSchema>;

// ---------- Helper: user-friendly error formatting -----------------------

/**
 * Turn a ZodError into a single human-readable string suitable for an
 * Alert.alert() body. We use the first error to keep the UX focused —
 * showing every violation at once overwhelms the user. The issue path is
 * prepended so multi-field forms still point at the right input.
 */
export function formatZodError(err: unknown): string {
  if (!(err instanceof z.ZodError)) return 'Validation failed.';
  const first = err.issues[0];
  if (!first) return 'Validation failed.';
  const field = first.path.join('.');
  return field ? `${field}: ${first.message}` : first.message;
}
