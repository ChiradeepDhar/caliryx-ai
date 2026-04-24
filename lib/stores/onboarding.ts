import { create } from 'zustand';

import type { ActivityLevel, Goal, Sex } from '@/lib/fitness/tdee';
import type {
  BiggestChallenge,
  CookingTime,
  CuisinePreference,
  DietPreference,
  EatOutFrequency,
  MealsPerDay,
  Motivation,
  SleepHours,
  StressLevel,
  WorkoutFrequency,
} from '@/types/database';

export type OnboardingDraft = {
  // Personal touchpoint — collected first so every subsequent screen can
  // greet the user by name ("Nice to meet you, Priya"). Written to
  // profiles.display_name at save time.
  displayName: string | null;

  // Hook Q&A collected before the calc flow (motivates the user and primes
  // personalised copy later on).
  motivation: Motivation | null;
  dietPreference: DietPreference | null;

  // Expanded Q&A (migration 0009) — feeds custom-plan generation. All of
  // these are skip-safe so a user who rushes through the flow still gets
  // a working calorie plan, just less personalised.
  mealsPerDay: MealsPerDay | null;
  cuisinePreference: CuisinePreference | null;
  cookingTime: CookingTime | null;
  eatOutFrequency: EatOutFrequency | null;
  workoutFrequency: WorkoutFrequency | null;
  sleepHours: SleepHours | null;
  stressLevel: StressLevel | null;
  biggestChallenge: BiggestChallenge | null;

  // Numeric/medical inputs that feed the TDEE calculation.
  sex: Sex | null;
  dobISO: string | null; // YYYY-MM-DD
  heightCm: number | null;
  weightKg: number | null;
  activity: ActivityLevel | null;
  goal: Goal | null;
};

type OnboardingStore = OnboardingDraft & {
  set: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
};

const EMPTY: OnboardingDraft = {
  displayName: null,
  motivation: null,
  dietPreference: null,
  mealsPerDay: null,
  cuisinePreference: null,
  cookingTime: null,
  eatOutFrequency: null,
  workoutFrequency: null,
  sleepHours: null,
  stressLevel: null,
  biggestChallenge: null,
  sex: null,
  dobISO: null,
  heightCm: null,
  weightKg: null,
  activity: null,
  goal: null,
};

export const useOnboardingDraft = create<OnboardingStore>((set) => ({
  ...EMPTY,
  set: (patch) => set(patch),
  reset: () => set(EMPTY),
}));
