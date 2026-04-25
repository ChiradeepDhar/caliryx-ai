/**
 * Calify AI — generic trend-card UI primitive.
 *
 * Reusable presentation component used by three placements:
 *   - Nutrition tab: "Weekly snapshot" card (avg cal, adherence)
 *   - Progress tab: "Pace" card (ETA or stalled intervention)
 *   - Progress tab: "Calorie context" card (bridges Nutrition → Progress)
 *
 * Purely presentational — takes strings and a tone, renders a card. Keeps
 * content composition at the call-site so each tab can phrase its own
 * insight correctly (we don't want a generic library guessing at copy).
 *
 * Tones map to the same muted accent palette we use on the StatsStrip:
 *   - positive → green (goal-aligned)
 *   - warning  → amber (regression / intervention)
 *   - neutral  → grey  (informational)
 *   - loading  → grey with reduced opacity (placeholder shape)
 */
import { StyleSheet, Text, View } from 'react-native';

export type TrendTone = 'positive' | 'warning' | 'neutral' | 'loading';

type Props = {
  label: string;
  value: string;
  hint?: string;
  tone?: TrendTone;
  /** Optional right-side accessory, e.g. small arrow or delta chip. */
  accessory?: React.ReactNode;
};

export function TrendCard({ label, value, hint, tone = 'neutral', accessory }: Props) {
  const accent = toneColor(tone);
  const isLoading = tone === 'loading';
  return (
    <View
      style={[
        styles.card,
        isLoading && styles.cardLoading,
        tone !== 'neutral' && tone !== 'loading'
          ? { borderLeftColor: accent, borderLeftWidth: 3 }
          : null,
      ]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, { color: accent }]}>{value}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {accessory ? <View style={styles.accessory}>{accessory}</View> : null}
    </View>
  );
}

function toneColor(tone: TrendTone): string {
  switch (tone) {
    case 'positive':
      return '#059669';
    case 'warning':
      return '#b45309';
    case 'loading':
      return '#9ca3af';
    case 'neutral':
    default:
      return '#111827';
  }
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    gap: 10,
  },
  cardLoading: { opacity: 0.6 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  value: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
  },
  hint: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 6,
    lineHeight: 17,
  },
  accessory: { alignSelf: 'flex-start' },
});
