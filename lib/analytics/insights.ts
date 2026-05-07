/**
 * Calify AI — deterministic insight rules.
 *
 * Pure functions over the same primitives the trend cards already consume
 * (food logs, measurements, profile, workouts). Each rule is a
 * `(args) => Insight | null` — null when the rule has no signal worth
 * surfacing for this user right now. The runner aggregates, drops nulls,
 * sorts by tone priority (warning > positive > neutral), and the Progress
 * tab renders the top 2.
 *
 * No LLM here. The rules are arithmetic pattern-matches the user could not
 * easily derive themselves at a glance:
 *
 *   R1 — Maintenance miscalibration. 14-day weight slope is functionally
 *        flat (<50 g/week absolute) but the user is averaging > 100 kcal/day
 *        over goal. Their TDEE estimate is wrong; the deficit they think
 *        they're running is actually maintenance.
 *
 *   R2 — Workout cadence vs goal. The user said "3-4/week" on onboarding;
 *        they've actually completed 1 in the last 7 days. Compare actual
 *        vs target.
 *
 *   R3 — Protein consistency. Count days in the last 7 that hit ≥80% of
 *        the protein goal. 5+ → positive; ≤2 → warning; middle zone hides
 *        (nothing useful to say).
 *
 *   R4 — Lift plateau. The user's strength PR (1RM) on at least one lift
 *        is more than 6 weeks old AND that lift has ≥3 logged sets — i.e.
 *        a plateau, not a new movement they tried once. Suggests a deload
 *        week. Powered by `liftPlateau` in pr-tracker.ts.
 *
 *   R5 — Volume regression. A strength lift's trailing 4-session average
 *        volume has dropped > 25% vs. the 4 sessions before that, AND the
 *        user has logged at least 8 sessions of the lift overall.
 *        Surfaces the per-lift "off peak" annotation already shown on
 *        workout details (Phase 2b.10) up to the Progress tab so users
 *        notice the slip without drilling into a specific section.
 *        Powered by `volumeRegression` in pr-tracker.ts.
 *
 * Adding a sixth rule is a single-file change: write the function, slot
 * it into `runInsightRules`. The component layer doesn't need to know what
 * rules exist — it just renders whatever the runner returns.
 */
import type { FoodLogWithFood } from '@/lib/foods';
import type { Measurement } from '@/lib/measurements';
import type { ProfileRow, WorkoutFrequency } from '@/types/database';
import {
  macroAdherence,
  weeklyCalorieBalance,
} from '@/lib/analytics/nutrition-trends';
import { liftPlateau, volumeRegression } from '@/lib/analytics/pr-tracker';
import { weightTrend } from '@/lib/analytics/progress-trends';
import type { WorkoutSetWithExercise } from '@/lib/workouts';

export type InsightTone = 'warning' | 'positive' | 'neutral';

export type Insight = {
  /** Stable id — used as a React key + future dismissal-set anchor. */
  id: string;
  title: string;
  body: string;
  tone: InsightTone;
};

/**
 * Sort priority. Higher = earlier in the list. Warnings always lead because
 * they're actionable; positives reinforce; neutrals are just FYI and rarely
 * earn a slot in the top-2 cap.
 */
const TONE_RANK: Record<InsightTone, number> = {
  warning: 3,
  positive: 2,
  neutral: 1,
};

/**
 * Onboarding workout-frequency answer → target sessions per 7-day window.
 * `none` is intentionally absent — that user said they don't train, and
 * R2 hides for them rather than nag (that's an onboarding-flow decision,
 * not an insight surface).
 */
const WORKOUT_FREQUENCY_TARGET: Record<
  Exclude<WorkoutFrequency, 'none'>,
  { min: number; label: string }
> = {
  '1_2': { min: 1, label: '1–2 / week' },
  '3_4': { min: 3, label: '3–4 / week' },
  '5_plus': { min: 5, label: '5+ / week' },
};

/** Threshold (g/week absolute) below which we treat weight as "flat" for R1. */
const FLAT_KG_PER_WEEK = 0.05;

/** Threshold (kcal/day) for R1's "non-trivial surplus vs goal" check. */
const SURPLUS_KCAL_PER_DAY = 100;

/* ------------------------------------------------------------------------- */
/* R1 — Maintenance miscalibration                                           */
/* ------------------------------------------------------------------------- */

/**
 * Fires when the user's weight has been functionally flat for 14 days but
 * their average calorie balance is more than ~100 kcal/day over goal.
 *
 * Interpretation depends on goal:
 *   - lose: warning — the "deficit" is actually maintenance. Either lower
 *     the target or push portions down.
 *   - maintain: positive — TDEE estimate was conservative; user has more
 *     headroom than the app initially calibrated.
 *
 * We skip 'gain' here because the symmetric case ("eating under but not
 * losing") is rare in practice and the copy gets convoluted.
 */
export function maintenanceMiscalibration(args: {
  logs: FoodLogWithFood[];
  measurements: Measurement[] | null | undefined;
  profile: Pick<ProfileRow, 'goal' | 'daily_calorie_goal'> | null | undefined;
  now?: Date;
}): Insight | null {
  const profile = args.profile;
  if (!profile?.daily_calorie_goal || !profile.goal) return null;
  if (profile.goal !== 'lose' && profile.goal !== 'maintain') return null;

  const trend = weightTrend(args.measurements, 14, args.now);
  if (trend.slopeKgPerDay == null) return null;
  // Need at least a fortnight-ish of points to claim "flat for two weeks".
  if (trend.points.length < 3) return null;

  const kgPerWeek = trend.slopeKgPerDay * 7;
  if (Math.abs(kgPerWeek) >= FLAT_KG_PER_WEEK) return null;

  const balance = weeklyCalorieBalance(
    args.logs,
    profile.daily_calorie_goal,
    7,
    args.now,
  );
  if (balance == null) return null;
  if (balance <= SURPLUS_KCAL_PER_DAY) return null;

  const overKcal = Math.round(balance);

  if (profile.goal === 'lose') {
    return {
      id: 'maintenance_miscalibration_lose',
      tone: 'warning',
      title: `Weight flat, averaging +${overKcal} kcal vs goal`,
      body: `Two weeks steady on the scale while running ~${overKcal} kcal/day over goal. Your real maintenance is likely about ${overKcal} kcal higher than we estimated — drop the goal or trim portions a notch to start the deficit.`,
    };
  }
  return {
    id: 'maintenance_miscalibration_maintain',
    tone: 'positive',
    title: `Holding steady at +${overKcal} kcal vs goal`,
    body: `Weight unchanged for 14 days even though you're averaging ${overKcal} kcal over goal — your true maintenance is higher than we estimated. You have headroom.`,
  };
}

/* ------------------------------------------------------------------------- */
/* R2 — Workout cadence vs goal                                              */
/* ------------------------------------------------------------------------- */

/**
 * Compares the user's onboarding-stated cadence (`profile.workout_frequency`)
 * against the count of *completed* workouts in the last 7 days. We only
 * count `ended_at != null` so an abandoned active session doesn't paper
 * over a gap.
 */
export function workoutCadence(args: {
  workouts: { started_at: string; ended_at: string | null }[];
  profile: Pick<ProfileRow, 'workout_frequency'> | null | undefined;
  now?: Date;
}): Insight | null {
  const wf = args.profile?.workout_frequency;
  if (!wf || wf === 'none') return null;
  const target = WORKOUT_FREQUENCY_TARGET[wf];
  if (!target) return null;

  const now = args.now ?? new Date();
  const cutoff = now.getTime() - 7 * 86_400_000;
  const recent = args.workouts.filter((w) => {
    if (w.ended_at == null) return false;
    const t = new Date(w.started_at).getTime();
    return Number.isFinite(t) && t >= cutoff;
  });
  const count = recent.length;

  if (count >= target.min) {
    return {
      id: 'workout_cadence_on_track',
      tone: 'positive',
      title: `${count} workouts this week — on plan`,
      body: `Your cadence goal is ${target.label}. Consistency compounds — every session you log makes the next one easier.`,
    };
  }
  const missed = target.min - count;
  return {
    id: 'workout_cadence_behind',
    tone: 'warning',
    title: `${count} of ${target.min} workouts this week`,
    body: `You set ${target.label} as your cadence. ${missed} more session${missed === 1 ? '' : 's'} in the next few days keeps you on track.`,
  };
}

/* ------------------------------------------------------------------------- */
/* R3 — Protein consistency                                                  */
/* ------------------------------------------------------------------------- */

/**
 * Counts the number of days in the last 7 where protein landed at ≥ 80%
 * of the user's `protein_goal_g`. Uses the same 80% threshold the macro
 * adherence card already uses elsewhere, so users see a consistent bar.
 *
 * 5+ → positive; ≤2 → warning. 3-4 days returns null — it's neither
 * praise- nor intervention-worthy and clutters the rail.
 */
export function proteinConsistency(args: {
  logs: FoodLogWithFood[];
  profile: Pick<ProfileRow, 'protein_goal_g'> | null | undefined;
  now?: Date;
}): Insight | null {
  const goal = args.profile?.protein_goal_g;
  if (!goal || goal <= 0) return null;
  const adh = macroAdherence(args.logs, { proteinG: goal }, 7, args.now);
  if (adh.protein == null) return null;
  const daysHit = Math.round(adh.protein * 7);

  if (daysHit >= 5) {
    return {
      id: 'protein_consistency_high',
      tone: 'positive',
      title: `Protein on point — ${daysHit}/7 days`,
      body: `You hit at least 80% of your ${goal}g protein goal on ${daysHit} of the last 7 days. Recovery and satiety thank you.`,
    };
  }
  if (daysHit <= 2) {
    return {
      id: 'protein_consistency_low',
      tone: 'warning',
      title: `Protein short — ${daysHit}/7 days`,
      body: `Only ${daysHit} day${daysHit === 1 ? '' : 's'} hit 80% of your ${goal}g goal this week. Add a serving to breakfast or lunch — easiest leverage point.`,
    };
  }
  return null;
}

/* ------------------------------------------------------------------------- */
/* R4 — Lift plateau                                                         */
/* ------------------------------------------------------------------------- */

/**
 * Fires when the user has a strength lift whose last 1RM PR is more than
 * 42 days (6 weeks) ago AND that lift has at least 3 sets logged. The
 * "≥3 sets" guard avoids false alarms on a movement the user tried once
 * and abandoned — that's not a plateau, it's just not their lift.
 *
 * One insight at most: the most-stalled lift wins. Listing every stalled
 * exercise would crowd the rail; surfacing the worst offender is enough
 * signal to act on. Uses 1RM (not weight or volume) because it combines
 * both axes — a flat 1RM means genuine non-progression, not just a
 * different rep scheme.
 *
 * Tone: neutral. We don't moralise about plateaus — they're normal, and
 * the copy steers toward "try a deload" rather than "you're slipping".
 */
export function liftPlateauInsight(args: {
  strengthSets: WorkoutSetWithExercise[] | null | undefined;
  now?: Date;
}): Insight | null {
  const sets = args.strengthSets;
  if (!sets || sets.length === 0) return null;
  const stall = liftPlateau(sets, args.now);
  if (!stall) return null;

  // Round to weeks for the copy — "47 days" reads clinical; "almost 7
  // weeks" feels like a coach.
  const weeks = Math.round(stall.daysSinceLastPR / 7);
  const weeksLabel = `${weeks} week${weeks === 1 ? '' : 's'}`;

  return {
    id: `lift_plateau_${stall.exerciseName.toLowerCase().replace(/\s+/g, '_')}`,
    tone: 'neutral',
    title: `${stall.exerciseName} hasn't PR'd in ${weeksLabel}`,
    body: `Your est. 1RM on ${stall.exerciseName} hasn't budged in about ${weeksLabel}. A short deload (one week at ~70% intensity) often unlocks the next jump — try it next session.`,
  };
}

/* ------------------------------------------------------------------------- */
/* R5 — Volume regression                                                    */
/* ------------------------------------------------------------------------- */

/**
 * Fires when a frequently-trained strength lift's trailing 4-session
 * average volume has dropped > 25% vs. the prior 4 sessions. The minimum
 * 8-session guard keeps this from misfiring on movements the user just
 * started — early-adoption variance ("I'll do triples today") looks like
 * a regression but isn't.
 *
 * One insight at most: most-regressed lift wins. Listing every regressed
 * exercise would crowd the rail; surfacing the worst offender is the
 * actionable signal.
 *
 * Tone: neutral. The drop might be a planned deload, not a problem — copy
 * acknowledges both possibilities and asks the user to reflect rather
 * than scold. Pairs nicely with R4: R4 catches plateaus (no new PR), R5
 * catches volume slips. Together they cover both axes of strength
 * regression without overlapping (a lift can plateau while volume holds,
 * and volume can drop while 1RM is fresh).
 */
export function volumeRegressionInsight(args: {
  strengthSets: WorkoutSetWithExercise[] | null | undefined;
  now?: Date;
}): Insight | null {
  const sets = args.strengthSets;
  if (!sets || sets.length === 0) return null;
  const result = volumeRegression(sets);
  if (!result) return null;

  const dropPct = Math.round(result.dropPct * 100);
  return {
    id: `volume_regression_${result.exerciseName.toLowerCase().replace(/\s+/g, '_')}`,
    tone: 'neutral',
    title: `${result.exerciseName} volume down ~${dropPct}%`,
    body: `Your last 4 ${result.exerciseName} sessions averaged ${result.recentAvgKg} kg of volume vs. ~${result.priorAvgKg} kg the four before. If this is a planned deload, ignore. If not, fatigue or rep quality might be the bottleneck — check sleep + recovery before pushing harder.`,
  };
}

/* ------------------------------------------------------------------------- */
/* Runner                                                                    */
/* ------------------------------------------------------------------------- */

/**
 * Run every rule, drop nulls, sort by tone priority. Caller renders the
 * top N (Progress currently caps at 2). Each rule is independent and pure
 * — adding a new one is a single-file change here, no component edits.
 */
export function runInsightRules(args: {
  logs: FoodLogWithFood[];
  measurements: Measurement[] | null | undefined;
  workouts: { started_at: string; ended_at: string | null }[];
  profile: ProfileRow | null | undefined;
  /** Optional: every strength set the user has ever logged. When omitted
   *  R4 hides cleanly. Caller passes the result of `useAllStrengthSets`. */
  strengthSets?: WorkoutSetWithExercise[] | null;
  now?: Date;
}): Insight[] {
  const candidates: (Insight | null)[] = [
    maintenanceMiscalibration({
      logs: args.logs,
      measurements: args.measurements,
      profile: args.profile,
      now: args.now,
    }),
    workoutCadence({
      workouts: args.workouts,
      profile: args.profile,
      now: args.now,
    }),
    proteinConsistency({
      logs: args.logs,
      profile: args.profile,
      now: args.now,
    }),
    liftPlateauInsight({
      strengthSets: args.strengthSets,
      now: args.now,
    }),
    volumeRegressionInsight({
      strengthSets: args.strengthSets,
      now: args.now,
    }),
  ];
  return candidates
    .filter((i): i is Insight => i !== null)
    .sort((a, b) => TONE_RANK[b.tone] - TONE_RANK[a.tone]);
}
