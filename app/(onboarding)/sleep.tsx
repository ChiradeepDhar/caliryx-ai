import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { SleepHours } from '@/types/database';

/**
 * Q&A 8/10 — average nightly sleep. Poor sleep sabotages weight goals via
 * cortisol and hunger dysregulation; for `under_6` users we'll surface
 * gentle reminders and keep deficit targets conservative.
 */

const OPTIONS: QuestionOption<SleepHours>[] = [
  { value: 'under_6', emoji: '😵', label: 'Less than 6 hours', description: 'Running on fumes' },
  { value: '6_7', emoji: '😴', label: '6–7 hours', description: 'Could use a bit more' },
  { value: '7_8', emoji: '🙂', label: '7–8 hours', description: 'Solid range' },
  { value: '8_plus', emoji: '🌙', label: '8+ hours', description: 'Well rested' },
];

export default function OnboardingSleep() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/stress');

  return (
    <QuestionScreen
      stepLabel="Your lifestyle · 8 of 10"
      title="How's your sleep on an average night?"
      subtitle="Sleep quietly runs half the weight-loss equation."
      options={OPTIONS}
      value={draft.sleepHours}
      onSelect={(v) => {
        draft.set({ sleepHours: v });
        next();
      }}
      onSkip={next}
    />
  );
}
