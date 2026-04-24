import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { WorkoutFrequency } from '@/types/database';

/**
 * Q&A 7/10 — workout cadence. This is separate from `activity_level`
 * (a lifestyle bucket fed into Mifflin-St Jeor). Workout frequency tells
 * us how much protein/carb support to recommend and whether to surface
 * workout-logging features prominently on the home screen.
 */

const OPTIONS: QuestionOption<WorkoutFrequency>[] = [
  { value: 'none', emoji: '😌', label: "I don't really work out", description: 'And that&apos;s fine' },
  { value: '1_2', emoji: '🚶', label: '1–2 times a week', description: 'Walks, occasional gym' },
  { value: '3_4', emoji: '🏋️', label: '3–4 times a week', description: 'Consistent routine' },
  { value: '5_plus', emoji: '🔥', label: '5+ times a week', description: 'Serious training load' },
];

export default function OnboardingWorkoutFrequency() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/sleep');

  return (
    <QuestionScreen
      stepLabel="Your lifestyle · 7 of 10"
      title="How often do you work out?"
      subtitle="Any movement counts — yoga, gym, running, sport."
      options={OPTIONS}
      value={draft.workoutFrequency}
      onSelect={(v) => {
        draft.set({ workoutFrequency: v });
        next();
      }}
      onSkip={next}
    />
  );
}
