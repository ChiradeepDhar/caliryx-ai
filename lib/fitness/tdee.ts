// Mifflin-St Jeor BMR + activity multiplier + goal calorie target + macro split.
// Pure functions; no I/O. Unit tests can pin these.

export type Sex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'lose' | 'maintain' | 'gain';

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary — desk job, little to no exercise',
  light: 'Light — 1–3 workouts / week',
  moderate: 'Moderate — 3–5 workouts / week',
  active: 'Active — 6–7 workouts / week',
  very_active: 'Very active — 2x daily training, manual job',
};

export const GOAL_LABEL: Record<Goal, string> = {
  lose: 'Lose fat',
  maintain: 'Maintain',
  gain: 'Gain muscle',
};

export const GOAL_CALORIE_DELTA: Record<Goal, number> = {
  lose: -500, // ~0.45 kg / week deficit
  maintain: 0,
  gain: 300, // lean surplus
};

/** Mifflin-St Jeor BMR. For sex='other' we average the male and female formulas. */
export function bmrMifflinStJeor(params: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
}): number {
  const { sex, weightKg, heightCm, ageYears } = params;
  const male = 10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5;
  const female = 10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161;
  if (sex === 'male') return male;
  if (sex === 'female') return female;
  return (male + female) / 2;
}

/** TDEE = BMR * activity multiplier. */
export function tdee(params: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
  activity: ActivityLevel;
}): number {
  const bmr = bmrMifflinStJeor(params);
  return bmr * ACTIVITY_MULTIPLIER[params.activity];
}

/** Daily calorie target after applying goal delta. */
export function dailyCalorieTarget(params: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
  activity: ActivityLevel;
  goal: Goal;
}): number {
  return tdee(params) + GOAL_CALORIE_DELTA[params.goal];
}

export type MacroTargets = { proteinG: number; fatG: number; carbsG: number };

/**
 * Protein target in g/kg of bodyweight, per goal. Rationale:
 *   - lose: higher protein to preserve lean mass in a deficit (ISSN: 1.8–2.2 g/kg)
 *   - maintain: standard active recommendation
 *   - gain: enough to support hypertrophy without crowding out surplus carbs
 */
export const PROTEIN_G_PER_KG: Record<Goal, number> = {
  lose: 2.0,
  maintain: 1.6,
  gain: 1.8,
};

/** Fat target in g/kg. 0.8 g/kg is the lower safe bound for hormonal health. */
export const FAT_G_PER_KG: Record<Goal, number> = {
  lose: 0.8,
  maintain: 0.9,
  gain: 0.9,
};

/**
 * Compute macro gram targets for a given calorie budget and bodyweight.
 *
 * Anchors protein and fat to g/kg bodyweight (sports-nutrition standard) and
 * fills the remaining calories with carbs. This gives sensible targets that
 * scale with the user — unlike a pure-percentage split, which can inflate
 * protein to unrealistic levels at high TDEE or crash it at low TDEE.
 */
export function macroGrams(params: {
  calories: number;
  weightKg: number;
  goal: Goal;
}): MacroTargets {
  const { calories, weightKg, goal } = params;
  const proteinG = Math.round(PROTEIN_G_PER_KG[goal] * weightKg);
  const fatG = Math.round(FAT_G_PER_KG[goal] * weightKg);
  const remainingKcal = Math.max(0, calories - proteinG * 4 - fatG * 9);
  const carbsG = Math.round(remainingKcal / 4);
  return { proteinG, fatG, carbsG };
}

/** Age in whole years from an ISO date-of-birth (YYYY-MM-DD). */
export function ageYearsFromDob(dobISO: string, now: Date = new Date()): number {
  const dob = new Date(dobISO);
  let years = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) years -= 1;
  return years;
}
