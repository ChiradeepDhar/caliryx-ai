import { useRouter } from 'expo-router';

import { QuestionScreen, type QuestionOption } from '@/components/question-screen';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { CuisinePreference } from '@/types/database';

/**
 * Q&A 4/10 — regional cuisine lean. Used to rank search results and seed
 * recipe suggestions with dishes the user actually eats. Single-select for
 * now; may graduate to multi-tag later.
 */

const OPTIONS: QuestionOption<CuisinePreference>[] = [
  { value: 'north_indian', emoji: '🫓', label: 'North Indian', description: 'Roti, dal, sabzi, parathas' },
  { value: 'south_indian', emoji: '🥥', label: 'South Indian', description: 'Idli, dosa, sambar, rasam' },
  { value: 'east_indian', emoji: '🐟', label: 'East Indian', description: 'Bengali, Assamese, Odia' },
  { value: 'west_indian', emoji: '🌶️', label: 'West Indian', description: 'Gujarati, Maharashtrian, Goan' },
  { value: 'pan_indian', emoji: '🍛', label: 'A bit of everything', description: 'No strong regional lean' },
  { value: 'international', emoji: '🍝', label: 'International', description: 'Continental, Asian, Middle-Eastern' },
  { value: 'no_preference', emoji: '🤷', label: 'No preference', description: 'Just show me anything' },
];

export default function OnboardingCuisine() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const next = () => router.push('/(onboarding)/cooking-time');

  return (
    <QuestionScreen
      stepLabel="About your eating · 4 of 10"
      title="Which cuisine do you eat most?"
      subtitle="We&apos;ll put those foods at the top of your search."
      options={OPTIONS}
      value={draft.cuisinePreference}
      onSelect={(v) => {
        draft.set({ cuisinePreference: v });
        next();
      }}
      onSkip={next}
    />
  );
}
