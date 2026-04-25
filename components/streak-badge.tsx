/**
 * Calify AI — streak badge.
 *
 * Tiny badge showing the user's current logging streak. Shows on three tabs
 * (Home, Nutrition, Progress) so the number is always one glance away —
 * consistency across surfaces reinforces the "this is my streak" identity.
 *
 * Two sizes:
 *   - compact: a pill (🔥 7d) for the Home tab header
 *   - full:    tappable row with an "at risk" warning when today's not logged
 *
 * Tap behaviour: opens a short popover explaining current + best streaks.
 * We use Alert.alert for the popover — no native dep, matches our existing
 * delete-confirmation pattern.
 *
 * When there's no streak:
 *   - compact renders nothing (return null) so it doesn't take up header
 *     space before the user has any streak to show.
 *   - full renders a gentle "Start a streak — log anything today" row.
 */
import { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FoodLog } from '@/lib/foods';
import {
  bestStreak as computeBest,
  loggingStreak,
  streakAtRisk,
} from '@/lib/analytics/streaks';

type CommonProps = {
  /** Food logs across the window to compute over. Pass the result of
   *  `useFoodLogsRange(14).data ?? []`. */
  logs: Pick<FoodLog, 'log_date'>[];
};

export function StreakBadge({ logs }: CommonProps) {
  const { streak, best, atRisk } = useStreakStats(logs);

  const onPress = () => {
    const title = streak > 0 ? `🔥 ${streak}-day streak` : 'No streak yet';
    const body =
      streak > 0
        ? `Your current streak is ${streak} day${streak === 1 ? '' : 's'}.` +
          (best > streak ? `\nPersonal best: ${best} days.` : '') +
          (atRisk
            ? '\n\nTip: log anything today to keep it going.'
            : '')
        : 'Log food on consecutive days and your streak will start here.';
    Alert.alert(title, body);
  };

  if (streak === 0) {
    // Full variant shows a prompt; compact caller decides to hide via
    // CompactStreakBadge. Returning a row here keeps the layout stable.
    return (
      <Pressable onPress={onPress} style={styles.rowEmpty}>
        <Text style={styles.rowEmptyText}>Start a logging streak</Text>
        <Text style={styles.rowEmptyHint}>Log any food today to begin.</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, atRisk && styles.rowAtRisk]}>
      <Text style={styles.fire}>🔥</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>
          {streak}-day streak
          {best > streak ? <Text style={styles.best}>  ·  best {best}</Text> : null}
        </Text>
        <Text style={styles.rowHint}>
          {atRisk ? 'At risk — log something today to keep it.' : 'Keep it going.'}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Compact pill for headers. Hides itself entirely when the streak is 0 — a
 * "0-day" pill is noise, and the home tab has limited vertical real estate.
 */
export function CompactStreakBadge({ logs }: CommonProps) {
  const { streak, atRisk } = useStreakStats(logs);
  if (streak === 0) return null;
  return (
    <View style={[styles.pill, atRisk && styles.pillAtRisk]}>
      <Text style={styles.pillText}>🔥 {streak}d</Text>
    </View>
  );
}

function useStreakStats(logs: Pick<FoodLog, 'log_date'>[]) {
  return useMemo(() => {
    const streak = loggingStreak(logs);
    const best = computeBest(logs);
    const atRisk = streakAtRisk(logs);
    return { streak, best, atRisk };
  }, [logs]);
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: '#fff7ed', // warm orange background for the fire
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  rowAtRisk: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  rowEmpty: {
    padding: 14,
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  rowEmptyText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  rowEmptyHint: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  fire: { fontSize: 22 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: '#9a3412' },
  rowHint: { fontSize: 12, color: '#9a3412', opacity: 0.8, marginTop: 2 },
  best: { fontSize: 12, fontWeight: '500', color: '#9a3412', opacity: 0.7 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  pillAtRisk: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  pillText: { fontSize: 12, fontWeight: '700', color: '#9a3412' },
});
