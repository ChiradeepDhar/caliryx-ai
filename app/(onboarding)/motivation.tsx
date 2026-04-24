import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { Motivation } from '@/types/database';

/**
 * Hook Q&A step 1 — "What brings you to Calify?"
 *
 * Purpose: emotional lock-in before the numeric onboarding steps. Users who
 * pick a reason feel more committed to the app ("I said I'm doing this for
 * my wedding") and we later reuse their pick in copy across the home / goal
 * / reminder screens. Optional: the user can skip, but the list has enough
 * variety that most people pick one.
 *
 * We collect the value into `useOnboardingDraft().motivation`. The final
 * save in `goal.tsx` writes it to `profiles.motivation` (migration 0008).
 */

type Option = {
  value: Motivation;
  emoji: string;
  label: string;
  description: string;
};

// Order matters: "lose weight" is the modal pick in the Indian market, so we
// put it first for lowest cognitive friction. "Just curious" goes last so
// users who pick it aren't accidentally biased by their motivation.
const OPTIONS: Option[] = [
  {
    value: 'lose_weight',
    emoji: '⚖️',
    label: 'Lose weight',
    description: 'Drop kilos, feel lighter',
  },
  {
    value: 'build_muscle',
    emoji: '💪',
    label: 'Build muscle',
    description: 'Lean bulk with intent',
  },
  {
    value: 'eat_healthier',
    emoji: '🥗',
    label: 'Eat healthier',
    description: 'Awareness over restriction',
  },
  {
    value: 'track_macros',
    emoji: '📊',
    label: 'Hit my macros',
    description: 'Dial in protein, carbs, fat',
  },
  {
    value: 'sports_performance',
    emoji: '🏃',
    label: 'Perform better',
    description: 'Fuel for running, lifting, sport',
  },
  {
    value: 'manage_condition',
    emoji: '🩺',
    label: 'Manage a condition',
    description: 'Diabetes, PCOS, BP, thyroid',
  },
  {
    value: 'just_curious',
    emoji: '👀',
    label: 'Just curious',
    description: 'See where my day adds up',
  },
];

export default function OnboardingMotivation() {
  const router = useRouter();
  const draft = useOnboardingDraft();

  const handleSelect = (value: Motivation) => {
    draft.set({ motivation: value });
    // Auto-advance — the picker IS the decision. One tap = one screen transition.
    router.push('/(onboarding)/diet');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.stepHint}>Getting to know you · 1 of 10</Text>
        <Text style={styles.title}>What brings you to Calify?</Text>
        <Text style={styles.subtitle}>
          Pick the one that fits best. We&apos;ll tailor reminders and copy around it.
        </Text>

        <View style={styles.list}>
          {OPTIONS.map((opt) => {
            const selected = draft.motivation === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => handleSelect(opt.value)}
                style={[styles.card, selected && styles.cardSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={styles.emoji}>{opt.emoji}</Text>
                <View style={styles.cardText}>
                  <Text style={[styles.cardLabel, selected && styles.cardLabelSelected]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.cardDesc, selected && styles.cardDescSelected]}>
                    {opt.description}
                  </Text>
                </View>
                <Text style={[styles.chevron, selected && styles.chevronSelected]}>›</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.skip} onPress={() => router.push('/(onboarding)/diet')}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40 },
  stepHint: { fontSize: 13, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  subtitle: { fontSize: 15, color: '#6b7280', lineHeight: 20, marginBottom: 24 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  cardSelected: {
    borderColor: '#111827',
    backgroundColor: '#111827',
  },
  emoji: { fontSize: 28 },
  cardText: { flex: 1 },
  cardLabel: { fontSize: 16, fontWeight: '600', color: '#111827' },
  cardLabelSelected: { color: '#fff' },
  cardDesc: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  cardDescSelected: { color: '#d1d5db' },
  chevron: { fontSize: 22, color: '#d1d5db' },
  chevronSelected: { color: '#d1d5db' },
  skip: {
    alignSelf: 'center',
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  skipText: { fontSize: 14, color: '#6b7280', fontWeight: '500' },
});
