import { create } from 'zustand';

import type { ActivityLevel, Goal, Sex } from '@/lib/fitness/tdee';
import type { DietPreference, Motivation } from '@/types/database';

export type OnboardingDraft = {
  // Hook Q&A (collected before the calc flow — motivates the user and
  // primes personalised copy later on).
  motivation: Motivation | null;
  dietPreference: DietPreference | null;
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
  motivation: null,
  dietPreference: null,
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
