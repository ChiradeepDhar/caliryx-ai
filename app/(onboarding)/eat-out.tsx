import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { EatOutFrequency } from '@/types/database';

/**
 * Q&A 6/10 — how often the user eats out or orders in. Restaurant meals
 * skew calorie estimates high (oil, ghee, extra portions); we use this to
 * suggest restaurant-friendly swaps and gently widen tolerances on days
 * the user's likely to have logged a restaurant meal.
 */

const OPTIONS: QuestionOption<EatOutFrequency>[] = [
  { value: 'rarely', emoji: '🏠', label: 'Rarely', description: 'Almost all home food' },
  { value: 'weekly', emoji: '📅', label: 'About once a week', description: 'An occasional treat' },
  { value: 'multiple_weekly', emoji: '🍽️', label: '2–3 times a week', description: 'Regular outings / deliveries' },
  { value: 'daily', emoji: '🛵', label: 'Most days', description: 'Restaurant / delivery is my default' },
];

export default function OnboardingEatOut() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/workout-frequency');

  return (
    <QuestionScreen
      stepLabel="About your eating · 6 of 10"
      title="How often do you eat out or order in?"
      subtitle="No judgement — this helps us set realistic targets."
      options={OPTIONS}
      value={draft.eatOutFrequency}
      onSelect={(v) => {
        draft.set({ eatOutFrequency: v });
        next();
      }}
      onSkip={next}
    />
  );
}
