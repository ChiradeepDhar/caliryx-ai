/**
 * Calify AI — weekly recap aggregator.
 *
 * Pure function over the same primitives the rest of the analytics layer
 * already consumes (food logs, measurements, workouts, profile). Returns a
 * compact `WeeklyRecap` object that powers two surfaces:
 *
 *   1. The "This week" card on Home — a glanceable summary of the user's
 *      current 7-day window (Mon → Sun, device-local time).
 *   2. The full recap modal at `/recap` — same data, hero-sized, with a
 *      Share button that captures the modal as a PNG.
 *
 * Why one shape for both surfaces: the share-capture has to render
 * pixel-identical to what the user just tapped on. If the in-app card
 * pulled different numbers from the modal, the screenshot would say
 * something subtly different from what the user expected. Single
 * aggregator = single source of truth.
 *
 * Window definition: weeks are Monday 00:00 to Sunday 23:59:59.999 local
 * time. We use Mon-Sun (not Sun-Sat) because every market-leading fitness
 * app does, and because a "weekend recap" feels more meaningful at the END
 * of a weekend (Sunday night) than the start.
 *
 * No I/O. No hooks. Caller passes already-fetched data, we crunch it.
 */
import type { FoodLogWithFood } from '@/lib/foods';
import type { Measurement } from '@/lib/measurements';
import type { ProfileRow } from '@/types/database';
import { bestStreak, loggingStreak } from '@/lib/analytics/streaks';
import {
  dailyTotalsWithinWindow,
  weeklyCalorieAverage,
  macroAdherence,
} from '@/lib/analytics/nutrition-trends';
import { weeklyPRCount } from '@/lib/analytics/pr-tracker';
import { toWeightPoints } from '@/lib/analytics/progress-trends';
import type { WorkoutSetWithExercise } from '@/lib/workouts';

/* ------------------------------------------------------------------------- */
/* Window helpers                                                            */
/* ------------------------------------------------------------------------- */

/**
 * Return the Monday-anchored week window enclosing `now`, in the device's
 * local timezone.
 *
 *   start: Mon 00:00:00.000 (local)
 *   end:   Sun 23:59:59.999 (local)
 *
 * If `now` is itself a Monday, we anchor to that Monday (the week we're in,
 * not the previous one). Sunday rolls into the same week (still day-of-week
 * 0 in JS but visually "end of the week").
 */
export function currentWeekWindow(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const d = new Date(now);
  // JS getDay: Sun=0, Mon=1, …, Sat=6. To find offset back to Monday:
  // Sun (0) → -6, Mon (1) → 0, Tue (2) → -1, …, Sat (6) → -5.
  const dow = d.getDay();
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  const start = new Date(d);
  start.setDate(d.getDate() + offsetToMon);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/** Same shape, but for the week BEFORE `now`. */
export function previousWeekWindow(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const cur = currentWeekWindow(now);
  const start = new Date(cur.start);
  start.setDate(start.getDate() - 7);
  const end = new Date(cur.end);
  end.setDate(end.getDate() - 7);
  return { start, end };
}

/**
 * Human-readable label for a week window. Same month → "Apr 20 – 26"; spans
 * months → "Apr 28 – May 4". Year is omitted unless the boundary crosses
 * year-end (Dec → Jan), in which case both years are shown.
 */
export function formatWeekLabel(start: Date, end: Date): string {
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();
  const monthShort = (d: Date) =>
    d.toLocaleString(undefined, { month: 'short' });
  if (sameMonth && sameYear) {
    return `${monthShort(start)} ${start.getDate()} – ${end.getDate()}`;
  }
  if (sameYear) {
    return `${monthShort(start)} ${start.getDate()} – ${monthShort(end)} ${end.getDate()}`;
  }
  return `${monthShort(start)} ${start.getDate()}, ${start.getFullYear()} – ${monthShort(end)} ${end.getDate()}, ${end.getFullYear()}`;
}

/* ------------------------------------------------------------------------- */
/* Recap shape                                                               */
/* ------------------------------------------------------------------------- */

export type WeeklyRecap = {
  /** Window bounds, inclusive. start = Mon 00:00; end = Sun 23:59. */
  windowStart: Date;
  windowEnd: Date;
  /** Display label e.g. "Apr 20 – 26". */
  windowLabel: string;

  /** Days in the window with at least one food log (0–7). */
  daysLogged: number;
  /** Average daily calories across the 7 days. Null if no goal data. */
  avgCalories: number | null;
  /**
   * Signed kcal/day vs goal (avg − goal). Positive = over goal; negative =
   * under. Null when goal is unset.
   */
  calorieGoalDelta: number | null;

  /** First weight reading inside (or just before) the window, in kg. */
  weightStartKg: number | null;
  /** Latest weight reading inside the window, in kg. */
  weightEndKg: number | null;
  /** Signed kg delta (end − start). Null unless both points exist. */
  weightDeltaKg: number | null;

  /** Completed workouts (ended_at != null) inside the window. */
  workoutCount: number;

  /** Logging streak as of windowEnd (uses standard yesterday-grace rule). */
  streakAtEnd: number;
  /** Best streak seen in the supplied logs. */
  streakBest: number;

  /**
   * Days in window where protein hit ≥80% of `protein_goal_g`. Null when
   * protein goal isn't set on profile.
   */
  proteinHitDays: number | null;

  /**
   * Number of strength PR-breaking sets logged in the window (Phase 2b.7).
   * 0 when no strength data was passed or no PR fell inside the week.
   */
  prsThisWeek: number;
};

/* ------------------------------------------------------------------------- */
/* Aggregator                                                                */
/* ------------------------------------------------------------------------- */

/**
 * Build a `WeeklyRecap` for the given week window. Defaults to the current
 * week (Mon → Sun); pass an explicit window to recap a previous week.
 *
 * The function is generous about input shape: pass everything you have and
 * we'll compute what we can. Missing data → null fields, never throws.
 */
export function buildWeeklyRecap(args: {
  logs: FoodLogWithFood[];
  measurements: Measurement[] | null | undefined;
  workouts: { started_at: string; ended_at: string | null }[];
  profile: ProfileRow | null | undefined;
  /** Optional all-time strength sets — used by Phase 2b.7 to count PRs in
   *  the window. When omitted, prsThisWeek defaults to 0. */
  strengthSets?: WorkoutSetWithExercise[] | null;
  /** Explicit window — defaults to currentWeekWindow(now). */
  window?: { start: Date; end: Date };
  now?: Date;
}): WeeklyRecap {
  const now = args.now ?? new Date();
  const win = args.window ?? currentWeekWindow(now);
  const days = 7;

  // ----- Calorie + adherence aggregates ---------------------------------
  // We compute against `windowEnd` rather than `now` so a recap of last
  // week reads as "Mon-Sun ending last Sunday", not "trailing 7 days from
  // right now". When window encloses now, this collapses to the same thing.
  const totals = dailyTotalsWithinWindow(args.logs, days, win.end);
  const dailyValues = Object.values(totals);
  const daysLogged = dailyValues.filter((t) => t.calories > 0).length;
  const avgCalories = weeklyCalorieAverage(args.logs, days, win.end);

  const goalKcal = args.profile?.daily_calorie_goal ?? null;
  const calorieGoalDelta =
    goalKcal && goalKcal > 0 && avgCalories != null
      ? avgCalories - goalKcal
      : null;

  // ----- Weight delta ---------------------------------------------------
  // Find the first reading at or after windowStart, and the last reading
  // at or before windowEnd. If only one boundary is missing, fall back to
  // the closest reading just before windowStart so the user sees movement
  // from "where they started the week".
  const points = toWeightPoints(args.measurements);
  const inWindow = points.filter(
    (p) =>
      p.at.getTime() >= win.start.getTime() &&
      p.at.getTime() <= win.end.getTime(),
  );
  const beforeWindow = points.filter((p) => p.at.getTime() < win.start.getTime());

  let weightStartKg: number | null = null;
  let weightEndKg: number | null = null;
  if (inWindow.length > 0) {
    weightStartKg = inWindow[0].kg;
    weightEndKg = inWindow[inWindow.length - 1].kg;
  }
  // Anchor to last reading before the window if we don't have one inside —
  // e.g. user weighed in Sunday-night-prior and hasn't logged again this week.
  if (weightStartKg == null && beforeWindow.length > 0) {
    weightStartKg = beforeWindow[beforeWindow.length - 1].kg;
  }
  if (weightEndKg == null && weightStartKg != null) {
    // No new weigh-in this week — recap shows "no change" rather than a gap.
    weightEndKg = weightStartKg;
  }
  const weightDeltaKg =
    weightStartKg != null && weightEndKg != null
      ? +(weightEndKg - weightStartKg).toFixed(2)
      : null;

  // ----- Workout count --------------------------------------------------
  const workoutCount = args.workouts.filter((w) => {
    if (w.ended_at == null) return false;
    const t = new Date(w.started_at).getTime();
    return (
      Number.isFinite(t) &&
      t >= win.start.getTime() &&
      t <= win.end.getTime()
    );
  }).length;

  // ----- Streaks --------------------------------------------------------
  // streakAtEnd is the streak as the user "saw" it on windowEnd. For the
  // current week this is just today's streak; for a past week it's the
  // count walking back from that Sunday.
  const streakAtEnd = loggingStreak(args.logs, win.end);
  const streakBestVal = bestStreak(args.logs);

  // ----- Protein hit days ----------------------------------------------
  const proteinGoalG = args.profile?.protein_goal_g ?? null;
  let proteinHitDays: number | null = null;
  if (proteinGoalG && proteinGoalG > 0) {
    const adh = macroAdherence(
      args.logs,
      { proteinG: proteinGoalG },
      days,
      win.end,
    );
    proteinHitDays =
      adh.protein != null ? Math.round(adh.protein * days) : null;
  }

  // ----- PRs in window (Phase 2b.7) ------------------------------------
  // Single-pass walk through full strength history; count distinct PR-
  // breaking sets that fall in [windowStart, windowEnd]. Strength-only;
  // pure function from pr-tracker.ts.
  const prsThisWeek = args.strengthSets
    ? weeklyPRCount(args.strengthSets, win.start, win.end)
    : 0;

  return {
    windowStart: win.start,
    windowEnd: win.end,
    windowLabel: formatWeekLabel(win.start, win.end),
    daysLogged,
    avgCalories,
    calorieGoalDelta,
    weightStartKg,
    weightEndKg,
    weightDeltaKg,
    workoutCount,
    streakAtEnd,
    streakBest: streakBestVal,
    proteinHitDays,
    prsThisWeek,
  };
}
