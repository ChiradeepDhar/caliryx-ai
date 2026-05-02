import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useProfileCompleteness } from '@/lib/profile';

/**
 * Profile-tab Q&A backfill entry point.
 *
 * Shown when the user has any of the 10 expanded Q&A columns still null
 * (most often: existing accounts whose `onboarding_completed_at` predates
 * migrations 0008 + 0009). Hides itself when the profile is fully complete
 * so it doesn't nag finished users.
 *
 * Tapping pushes the profile modal stack at `/profile/edit`.
 */
export function CompleteProfileBanner() {
  const { filled, total, pct } = useProfileCompleteness();

  // Hide when fully complete or when we have no profile yet (signed-out
  // splits never reach this surface, but defensive).
  if (total === 0 || filled >= total) return null;

  return (
    <Pressable
      onPress={() => router.push('/profile/edit')}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Complete your profile: ${filled} of ${total} answered`}
    >
      <View style={styles.row}>
        <Text style={styles.icon}>✨</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Complete your profile</Text>
          <Text style={styles.subtitle}>
            {filled} of {total} answered · sharper recommendations
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#eef2ff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { fontSize: 22 },
  title: { fontSize: 15, fontWeight: '700', color: '#1e1b4b' },
  subtitle: { fontSize: 13, color: '#4338ca', marginTop: 2 },
  chevron: { fontSize: 22, color: '#6366f1', fontWeight: '600' },
  track: {
    height: 6,
    backgroundColor: '#e0e7ff',
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: '#6366f1', borderRadius: 3 },
});
