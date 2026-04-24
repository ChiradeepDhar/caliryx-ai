import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Shared layout for the auto-advance card-picker Q&A screens in the
 * onboarding flow. Keeps the visual language identical across all
 * (motivation, diet, meals-per-day, cuisine, cooking-time, eat-out,
 * workout-frequency, sleep, stress, biggest-challenge) without each
 * screen reinventing the same stack of styles.
 *
 * Contract:
 *   - `options` is a list of single-select cards. Tapping one fires
 *     `onSelect(value)` — the caller saves to draft + navigates.
 *   - `value` highlights the currently-picked option (for back-nav
 *     reveals the previous choice).
 *   - `onSkip` is optional; passing it renders a "Skip" link.
 *   - `stepLabel` shows a progress cue ("Step 4 of 11") — optional.
 */

export type QuestionOption<T extends string> = {
  value: T;
  emoji: string;
  label: string;
  description?: string;
};

type Props<T extends string> = {
  stepLabel?: string;
  title: string;
  subtitle?: string;
  options: QuestionOption<T>[];
  value: T | null;
  onSelect: (value: T) => void;
  onSkip?: () => void;
  skipLabel?: string;
};

export function QuestionScreen<T extends string>({
  stepLabel,
  title,
  subtitle,
  options,
  value,
  onSelect,
  onSkip,
  skipLabel = 'Skip for now',
}: Props<T>) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {stepLabel ? <Text style={styles.stepHint}>{stepLabel}</Text> : null}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

        <View style={styles.list}>
          {options.map((opt) => {
            const selected = value === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => onSelect(opt.value)}
                style={[styles.card, selected && styles.cardSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={styles.emoji}>{opt.emoji}</Text>
                <View style={styles.cardText}>
                  <Text style={[styles.cardLabel, selected && styles.cardLabelSelected]}>
                    {opt.label}
                  </Text>
                  {opt.description ? (
                    <Text style={[styles.cardDesc, selected && styles.cardDescSelected]}>
                      {opt.description}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.chevron, selected && styles.chevronSelected]}>›</Text>
              </Pressable>
            );
          })}
        </View>

        {onSkip ? (
          <Pressable style={styles.skip} onPress={onSkip}>
            <Text style={styles.skipText}>{skipLabel}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40 },
  stepHint: { fontSize: 13, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 8, marginBottom: 6 },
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
  emoji: { fontSize: 26 },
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
