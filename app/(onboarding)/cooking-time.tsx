import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { CookingTime } from '@/types/database';

/**
 * Q&A 5/10 — cooking bandwidth. Someone in 'under_15' should never see a
 * 45-minute biryani recipe as a default suggestion; someone in 'love_cooking'
 * welcomes ambitious recipes.
 */

const OPTIONS: QuestionOption<CookingTime>[] = [
  { value: 'under_15', emoji: '⚡', label: 'Under 15 minutes', description: 'I want it fast' },
  { value: '15_30', emoji: '⏱️', label: '15–30 minutes', description: 'Quick weekday dinners' },
  { value: '30_60', emoji: '🍳', label: '30–60 minutes', description: 'I enjoy the process' },
  { value: 'love_cooking', emoji: '👨‍🍳', label: 'I love cooking', description: 'Give me the recipe — I&apos;ll take my time' },
  { value: 'dont_cook', emoji: '🥡', label: 'I don&apos;t really cook', description: 'Mostly order in or home meals are cooked for me' },
];

export default function OnboardingCookingTime() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/eat-out');

  return (
    <QuestionScreen
      stepLabel="About your eating · 5 of 10"
      title="How much time do you spend cooking?"
      subtitle="Recipe suggestions will match the time you have."
      options={OPTIONS}
      value={draft.cookingTime}
      onSelect={(v) => {
        draft.set({ cookingTime: v });
        next();
      }}
      onSkip={next}
    />
  );
}
