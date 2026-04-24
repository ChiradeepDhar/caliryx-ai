import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { MealsPerDay } from '@/types/database';

/**
 * Q&A 3/10 — how many meals the user typically eats in a day.
 * Drives meal-template suggestions and how we split the day's calorie target
 * (3 meals → bigger portions each; 5+ → smaller frequent snacks).
 */

const OPTIONS: QuestionOption<MealsPerDay>[] = [
  { value: '2', emoji: '🍽️', label: '2 meals', description: 'Light breakfast-skipper style' },
  { value: '3', emoji: '🥗', label: '3 meals', description: 'Classic breakfast, lunch, dinner' },
  { value: '4', emoji: '🍱', label: '4 meals', description: '3 + one snack' },
  { value: '5_plus', emoji: '🥨', label: '5 or more', description: 'Smaller frequent meals' },
  { value: 'irregular', emoji: '🤷', label: 'It varies a lot', description: 'No fixed pattern' },
];

export default function OnboardingMealsPerDay() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/cuisine');

  return (
    <QuestionScreen
      stepLabel="About your eating · 3 of 10"
      title="How many meals do you usually eat?"
      subtitle="Ballpark is fine. We use it to split your daily calories sensibly."
      options={OPTIONS}
      value={draft.mealsPerDay}
      onSelect={(v) => {
        draft.set({ mealsPerDay: v });
        next();
      }}
      onSkip={next}
    />
  );
}
