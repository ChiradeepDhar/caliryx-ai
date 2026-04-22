/**
 * Calify AI — pure macro aggregation helpers.
 *
 * These functions take already-fetched food_log rows (joined with their food
 * catalog entry) and compute totals. No I/O, no hooks — they're trivially
 * unit-testable and reusable by any screen that has the data.
 *
 * Why here and not inlined per-screen:
 *   - Home dashboard shows daily totals.
 *   - Nutrition screen shows per-meal totals AND daily totals.
 *   - Eventually: weekly averages, trends.
 * Centralising keeps the rounding/accumulation rules identical everywhere.
 *
 * Rounding rule: we sum raw float values from Postgres `numeric`, and round
 * only at the final display boundary. The DB stores per-100g macros to 2dp,
 * but a food_log multiplies by `servings` (also numeric), so intermediate
 * sums can have many decimals. Rounding early would compound error across
 * dozens of entries; rounding once at the end caps error at ±0.5 of a gram.
 */
import type { FoodLogWithFood, MealType } from '@/lib/foods';

export type MacroTotals = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

export const EMPTY_TOTALS: MacroTotals = {
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
};

export const MEAL_ORDER: readonly MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
] as const;

export const MEAL_LABEL: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

/**
 * Macros contributed by a single food_log row = (per-serving macros) × servings.
 * The catalog stores macros per `serving_size_g`, but the "serving" we
 * multiply by is conceptual — one catalog row's serving IS the unit. The
 * user logs `servings=2` meaning two servings of that food.
 */
export function macrosForLog(log: FoodLogWithFood): MacroTotals {
  const s = Number(log.servings) || 0;
  const f = log.food;
  return {
    calories: Number(f.calories) * s,
    proteinG: Number(f.protein_g) * s,
    carbsG: Number(f.carbs_g) * s,
    fatG: Number(f.fat_g) * s,
  };
}

/** Sum an array of totals into one. */
export function sumTotals(items: MacroTotals[]): MacroTotals {
  const out: MacroTotals = { ...EMPTY_TOTALS };
  for (const t of items) {
    out.calories += t.calories;
    out.proteinG += t.proteinG;
    out.carbsG += t.carbsG;
    out.fatG += t.fatG;
  }
  return out;
}

/** Rounded to whole numbers for display; preserves zeros. */
export function roundTotals(t: MacroTotals): MacroTotals {
  return {
    calories: Math.round(t.calories),
    proteinG: Math.round(t.proteinG),
    carbsG: Math.round(t.carbsG),
    fatG: Math.round(t.fatG),
  };
}

/** Total for a day, rounded. */
export function totalsForDay(logs: FoodLogWithFood[]): MacroTotals {
  return roundTotals(sumTotals(logs.map(macrosForLog)));
}

/**
 * Group logs by meal type. Meals with no logs still appear (empty arrays) so
 * the UI can render all four sections without a conditional per meal.
 */
export function groupByMeal(
  logs: FoodLogWithFood[],
): Record<MealType, FoodLogWithFood[]> {
  const out: Record<MealType, FoodLogWithFood[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };
  for (const log of logs) out[log.meal_type].push(log);
  return out;
}

/** Per-meal totals, rounded. Always contains all four keys. */
export function totalsByMeal(
  logs: FoodLogWithFood[],
): Record<MealType, MacroTotals> {
  const grouped = groupByMeal(logs);
  return {
    breakfast: roundTotals(sumTotals(grouped.breakfast.map(macrosForLog))),
    lunch: roundTotals(sumTotals(grouped.lunch.map(macrosForLog))),
    dinner: roundTotals(sumTotals(grouped.dinner.map(macrosForLog))),
    snack: roundTotals(sumTotals(grouped.snack.map(macrosForLog))),
  };
}
