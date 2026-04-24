import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { StressLevel } from '@/types/database';

/**
 * Q&A 9/10 — self-reported stress. Proxies emotional-eating risk and
 * informs tone of nudges. For `very_high` stress users we'll recommend a
 * smaller calorie deficit (stress sabotages restrictive plans) and lean
 * into sustainable-habit copy.
 */

const OPTIONS: QuestionOption<StressLevel>[] = [
  { value: 'low', emoji: '😌', label: 'Pretty chill', description: 'Life feels in balance' },
  { value: 'moderate', emoji: '🙂', label: 'Moderate', description: 'Usual ups and downs' },
  { value: 'high', emoji: '😰', label: 'High', description: 'Work, family, lots going on' },
  { value: 'very_high', emoji: '🥵', label: 'Very high', description: "I'm stretched thin" },
];

export default function OnboardingStress() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/biggest-challenge');

  return (
    <QuestionScreen
      stepLabel="Your lifestyle · 9 of 10"
      title="How stressed do you usually feel?"
      subtitle="We&apos;ll keep targets realistic for where you are."
      options={OPTIONS}
      value={draft.stressLevel}
      onSelect={(v) => {
        draft.set({ stressLevel: v });
        next();
      }}
      onSkip={next}
    />
  );
}
