import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { BiggestChallenge } from '@/types/database';

/**
 * Q&A 10/10 — the user's single biggest self-reported challenge. Highest-
 * signal field for personalising the home screen — each value maps to a
 * dedicated tip / content slot on the dashboard (e.g. 'snacking' → low-cal
 * snack suggestions + water reminder).
 *
 * Final Q&A step before the numeric calc flow (basics → activity → goal).
 */

const OPTIONS: QuestionOption<BiggestChallenge>[] = [
  { value: 'snacking', emoji: '🍿', label: 'Snacking', description: 'Mindless munching between meals' },
  { value: 'portion_control', emoji: '🍛', label: 'Portion control', description: 'I eat right but too much of it' },
  { value: 'emotional_eating', emoji: '😔', label: 'Emotional eating', description: 'Food calms me down' },
  { value: 'eating_out', emoji: '🛵', label: 'Eating out a lot', description: 'Hard to eat well at restaurants' },
  { value: 'no_time_to_cook', emoji: '⏰', label: 'No time to cook', description: 'Quick options pull me off plan' },
  { value: 'inconsistency', emoji: '🔁', label: 'Being consistent', description: 'Start strong, lose steam' },
  { value: 'lack_of_knowledge', emoji: '🤔', label: "I don't know what to eat", description: 'Conflicting advice everywhere' },
];

export default function OnboardingBiggestChallenge() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/basics');

  return (
    <QuestionScreen
      stepLabel="One last thing · 10 of 10"
      title="What's your biggest challenge?"
      subtitle="We&apos;ll focus your home screen around this."
      options={OPTIONS}
      value={draft.biggestChallenge}
      onSelect={(v) => {
        draft.set({ biggestChallenge: v });
        next();
      }}
      onSkip={next}
    />
  );
}
