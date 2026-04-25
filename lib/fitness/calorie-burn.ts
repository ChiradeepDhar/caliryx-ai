/**
 * Calify AI — workout calorie-burn estimator (Phase 2b.5, Step 1).
 *
 * Estimates how many kcal a workout burned. Pure functions, no I/O.
 *
 * Why MET-based and not heart-rate based:
 *   We have no HR sensor input. MET (Metabolic Equivalent of Task) values
 *   from the Compendium of Physical Activities (Ainsworth et al., 2011) give
 *   a reasonable approximation from category alone. We use conservative
 *   defaults — underestimating burn is the safe direction. Overestimating
 *   would let users eat into a phantom budget and stall their goal.
 *
 * Formula:
 *   kcal = MET × weight_kg × hours
 *
 * Strategy by category:
 *   - cardio sets explicitly carry duration_s → use it directly.
 *   - non-cardio (strength/mobility/sport/other) → pro-rate the workout's
 *     total elapsed time across non-cardio sets weighted by their category
 *     MET. This matters because strength sets don't carry a duration but
 *     the rest periods + setup are still real time on task.
 *
 * Decoupled from `lib/workouts.ts` types to avoid a circular import — we
 * accept structurally-typed minimal inputs instead.
 */

/**
 * MET values per exercise category. Conservative side of the published
 * range. See Compendium codes:
 *   - strength: 02050 (resistance training, multiple muscle groups, vigorous)
 *     published 6.0; we use 5.0 to err low for hobbyists.
 *   - cardio: averaged across moderate run/cycle/swim ~7.0
 *   - mobility: 02150 (yoga, hatha) ~2.5
 *   - sport: averaged across general recreational sport ~6.0
 *   - other: generic light-moderate activity ~3.0
 */
export const MET_BY_CATEGORY: Record<string, number> = {
  strength: 5.0,
  cardio: 7.0,
  mobility: 2.5,
  sport: 6.0,
  other: 3.0,
};

/** Fallback bodyweight if the user has no measurements yet (rare). */
export const DEFAULT_WEIGHT_KG = 70;

/** Minimum bodyweight to clamp at — keeps the estimator stable for buggy data. */
const MIN_WEIGHT_KG = 30;
/** Maximum bodyweight ceiling — same reason. */
const MAX_WEIGHT_KG = 250;

export function metForCategory(category: string | null | undefined): number {
  if (!category) return MET_BY_CATEGORY.other;
  return MET_BY_CATEGORY[category] ?? MET_BY_CATEGORY.other;
}

/** Minimal shape needed from a workout row for burn estimation. */
export type BurnWorkout = {
  started_at: string;
  ended_at: string | null;
};

/** Minimal shape needed from a joined set row for burn estimation. */
export type BurnSet = {
  duration_s: number | null;
  exercise: { category: string | null };
};

/**
 * Estimate kcal burned for a single workout. Returns 0 if the workout
 * isn't ended or has no sets — we only count completed work.
 */
export function estimateWorkoutKcal(
  workout: BurnWorkout,
  sets: BurnSet[],
  weightKg: number = DEFAULT_WEIGHT_KG,
): number {
  if (!workout.ended_at || sets.length === 0) return 0;

  // Clamp weight to a sane band so a typo'd measurement (3 kg, 999 kg)
  // doesn't produce wild numbers.
  const w = Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, weightKg));

  const totalSeconds =
    (new Date(workout.ended_at).getTime() - new Date(workout.started_at).getTime()) / 1000;
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 0;

  // Cardio sets: explicit duration → MET × weight × hours.
  let cardioKcal = 0;
  let cardioSeconds = 0;
  let nonCardioMetSum = 0;
  let nonCardioCount = 0;

  for (const s of sets) {
    const cat = s.exercise.category;
    if (cat === 'cardio' && s.duration_s && s.duration_s > 0) {
      cardioKcal += MET_BY_CATEGORY.cardio * w * (s.duration_s / 3600);
      cardioSeconds += s.duration_s;
    } else {
      nonCardioMetSum += metForCategory(cat);
      nonCardioCount++;
    }
  }

  // Remaining session time is non-cardio. Allocate at the average MET of
  // non-cardio sets so a 30-min mixed-strength workout vs a 30-min mobility
  // session land at different totals.
  const nonCardioSeconds = Math.max(0, totalSeconds - cardioSeconds);
  const avgNonCardioMet =
    nonCardioCount > 0 ? nonCardioMetSum / nonCardioCount : MET_BY_CATEGORY.strength;
  const nonCardioKcal = avgNonCardioMet * w * (nonCardioSeconds / 3600);

  return Math.max(0, Math.round(cardioKcal + nonCardioKcal));
}

/**
 * Aggregate kcal across a batch of workouts (e.g. today's completed sessions).
 */
export function totalBurnKcal(
  workouts: { workout: BurnWorkout; sets: BurnSet[] }[],
  weightKg: number = DEFAULT_WEIGHT_KG,
): number {
  return workouts.reduce(
    (acc, { workout, sets }) => acc + estimateWorkoutKcal(workout, sets, weightKg),
    0,
  );
}
