/**
 * Calify AI — nutrition trend analytics.
 *
 * Pure functions over a food-log window + profile goals. Backs the "weekly
 * snapshot" card on Nutrition and the calorie-context half of the Progress
 * correlation card.
 *
 * Why compute client-side:
 *   - The user scale is 1 × N logs where N ≤ ~25 entries per week. A week's
 *     worth of logs is a few kilobytes; summing them in JS is microseconds.
 *   - We already pull logs for the day on two tabs. Extending the window to
 *     7–14 days is one bigger SELECT, not a new endpoint.
 *   - We don't yet have a Postgres view for weekly aggregates (decision:
 *     defer until users have ≥ 2 months of data to see the read cost).
 *
 * Every function here is pure. It takes data + a reference time (default:
 * now) and returns a value. No React, no network, no hooks.
 */
import type { FoodLogWithFood } from '@/lib/foods';
import { macrosForLog, type MacroTotals } from '@/lib/nutrition/totals';

/** YYYY-MM-DD for a Date in device-local tz. Mirrors `todayIso` in foods.ts. */
function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Build the list of YYYY-MM-DD keys for the last `days` days inclusive of today. */
function recentDayKeys(days: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    out.push(localDayKey(d));
  }
  return out;
}

/**
 * Aggregate macros per day for the supplied window. Missing days appear
 * with zero totals so callers can divide by the full window length to get
 * an honest average (i.e. skipping three days means the avg actually drops).
 *
 * Days outside the window are ignored — the caller controls the range.
 */
export function dailyTotalsWithinWindow(
  logs: FoodLogWithFood[],
  days: number,
  now: Date = new Date(),
): Record<string, MacroTotals> {
  const keys = recentDayKeys(days, now);
  const acc: Record<string, MacroTotals> = {};
  for (const k of keys) acc[k] = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const l of logs) {
    if (!(l.log_date in acc)) continue;
    const m = macrosForLog(l);
    acc[l.log_date].calories += m.calories;
    acc[l.log_date].proteinG += m.proteinG;
    acc[l.log_date].carbsG += m.carbsG;
    acc[l.log_date].fatG += m.fatG;
  }
  return acc;
}

/**
 * Average daily calories over the window, rounded to the nearest kcal.
 * Days with zero logs count as zero (a skipped day is a real signal).
 * Returns null if the window is empty — caller decides whether to hide
 * the card or show "keep logging to see this."
 */
export function weeklyCalorieAverage(
  logs: FoodLogWithFood[],
  days: number = 7,
  now: Date = new Date(),
): number | null {
  if (days <= 0) return null;
  const totals = dailyTotalsWithinWindow(logs, days, now);
  const values = Object.values(totals);
  if (values.length === 0) return null;
  const sum = values.reduce((a, t) => a + t.calories, 0);
  return Math.round(sum / values.length);
}

/**
 * Calorie balance vs. goal, signed.
 *
 *   balance = avgDailyCalories − dailyCalorieGoal
 *
 * Positive = user is over goal on average (drives weight up at ~7700 kcal
 * per kg of fat — a rough but useful mental model for the UX copy).
 * Negative = under goal (drives weight down).
 *
 * Returns null if either side is unavailable. `goalKcal === 0` is treated
 * as unset (matches what `useProfile` returns for pre-onboarding users).
 */
export function weeklyCalorieBalance(
  logs: FoodLogWithFood[],
  goalKcal: number | null | undefined,
  days: number = 7,
  now: Date = new Date(),
): number | null {
  if (!goalKcal || goalKcal <= 0) return null;
  const avg = weeklyCalorieAverage(logs, days, now);
  if (avg == null) return null;
  return avg - goalKcal;
}

/**
 * Fraction of days in the window where the user logged at least one food.
 * Returned as 0–1, not 0–100. UI layers that want a percentage multiply.
 */
export function adherencePct(
  logs: FoodLogWithFood[],
  days: number = 7,
  now: Date = new Date(),
): number {
  if (days <= 0) return 0;
  const totals = dailyTotalsWithinWindow(logs, days, now);
  const logged = Object.values(totals).filter((t) => t.calories > 0).length;
  return logged / days;
}

/**
 * Per-macro adherence: fraction of days the user hit ≥ 80% of their goal
 * for each macro. 80% is the threshold we call "hitting" a goal — giving
 * users a realistic bar rather than demanding exact matches that nobody
 * hits. Returns 0–1 per macro, or null if the corresponding goal is unset.
 *
 * The 80% threshold also matches how most fitness coaches discuss macro
 * "close enough" — an athlete eating 155 g protein on a 180 g goal hit
 * their protein for the day; forcing 100% would be misleading and punishing.
 */
export function macroAdherence(
  logs: FoodLogWithFood[],
  goals: {
    proteinG?: number | null;
    carbsG?: number | null;
    fatG?: number | null;
  },
  days: number = 7,
  now: Date = new Date(),
): {
  protein: number | null;
  carbs: number | null;
  fat: number | null;
} {
  const totals = dailyTotalsWithinWindow(logs, days, now);
  const values = Object.values(totals);
  const compute = (goal: number | null | undefined, pick: (t: MacroTotals) => number) => {
    if (!goal || goal <= 0) return null;
    if (values.length === 0) return 0;
    const hit = values.filter((t) => pick(t) >= goal * 0.8).length;
    return hit / values.length;
  };
  return {
    protein: compute(goals.proteinG, (t) => t.proteinG),
    carbs: compute(goals.carbsG, (t) => t.carbsG),
    fat: compute(goals.fatG, (t) => t.fatG),
  };
}

/**
 * One-shot summary the cards consume. Calls everything above in one pass
 * so the component doesn't have to juggle three hook outputs.
 */
export type WeeklySummary = {
  avgCalories: number | null;
  calorieBalance: number | null;
  adherence: number;
  macros: {
    protein: number | null;
    carbs: number | null;
    fat: number | null;
  };
  /** Count of days in the window with at least one log. */
  daysLogged: number;
};

export function weeklySummary(
  logs: FoodLogWithFood[],
  goals: {
    calorieGoal?: number | null;
    proteinG?: number | null;
    carbsG?: number | null;
    fatG?: number | null;
  },
  days: number = 7,
  now: Date = new Date(),
): WeeklySummary {
  const totals = dailyTotalsWithinWindow(logs, days, now);
  const values = Object.values(totals);
  const daysLogged = values.filter((t) => t.calories > 0).length;
  return {
    avgCalories: weeklyCalorieAverage(logs, days, now),
    calorieBalance: weeklyCalorieBalance(logs, goals.calorieGoal, days, now),
    adherence: adherencePct(logs, days, now),
    macros: macroAdherence(logs, goals, days, now),
    daysLogged,
  };
}
