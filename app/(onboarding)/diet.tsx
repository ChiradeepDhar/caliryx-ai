import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboardingDraft } from '@/lib/stores/onboarding';
import type { DietPreference } from '@/types/database';

/**
 * Hook Q&A step 2 — "What do you eat?"
 *
 * Purpose: surface culturally relevant food results on day one. An Indian
 * user who sets this to `veg` should never see chicken biryani at the top
 * of their default food search — that single detail decides whether the
 * app "gets them".
 *
 * The selection is written to the draft and later persisted in
 * `profiles.diet_preference` (migration 0008). The food-search screen will
 * read it off the profile and apply a filter against `foods.diet_tag`
 * (migration 0007): veg → only veg rows, eggetarian → veg+egg, pescetarian
 * → veg+egg+fish, non_veg → no filter. The user can override the filter
 * per-search if they want to look something up outside their default diet.
 *
 * Order below matches the Indian population distribution (majority veg first)
 * so the modal pick is closest to the default tap target.
 */

type Option = {
  value: DietPreference;
  emoji: string;
  label: string;
  description: string;
};

const OPTIONS: Option[] = [
  {
    value: 'veg',
    emoji: '🥬',
    label: 'Vegetarian',
    description: 'Plant + dairy. No eggs, fish, or meat.',
  },
  {
    value: 'eggetarian',
    emoji: '🥚',
    label: 'Eggetarian',
    description: 'Vegetarian + eggs.',
  },
  {
    value: 'pescetarian',
    emoji: '🐟',
    label: 'Eat fish',
    description: 'Vegetarian + eggs + seafood.',
  },
  {
    value: 'non_veg',
    emoji: '🍗',
    label: 'Non-vegetarian',
    description: 'Everything — chicken, mutton, fish, eggs.',
  },
];

export default function OnboardingDiet() {
  const router = useRouter();
  const draft = useOnboardingDraft();

  const handleSelect = (value: DietPreference) => {
    draft.set({ dietPreference: value });
    router.push('/(onboarding)/meals-per-day');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.stepHint}>Getting to know you · 2 of 10</Text>
        <Text style={styles.title}>What do you eat?</Text>
        <Text style={styles.subtitle}>
          We&apos;ll show foods that match your diet first. You can change this any time in Profile.
        </Text>

        <View style={styles.list}>
          {OPTIONS.map((opt) => {
            const selected = draft.dietPreference === opt.value;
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

        <Pressable style={styles.skip} onPress={() => router.push('/(onboarding)/meals-per-day')}>
          <Text style={styles.skipText}>Skip — I&apos;ll decide later</Text>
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
  cardSelected: { borderColor: '#111827', backgroundColor: '#111827' },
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
