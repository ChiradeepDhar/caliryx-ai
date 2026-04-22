import { create } from 'zustand';

import type { ActivityLevel, Goal, Sex } from '@/lib/fitness/tdee';

export type OnboardingDraft = {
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
