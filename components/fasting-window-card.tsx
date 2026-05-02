/**
 * Calify AI — fasting / eating-window banner (Phase 2b.6 Pillar 4).
 *
 * Renders on the Nutrition tab when the user has picked a fasting protocol.
 * Three visual states map to the three FastingStatus kinds:
 *
 *   - inactive: nothing rendered (user has fasting_mode = NULL or 'none').
 *   - eating:   green card. "Eating window: 12 PM – 8 PM · 3h 22m left".
 *   - fasting:  slate card. "Fasting · 4h 18m until window opens at 12 PM".
 *
 * Refresh cadence:
 *   The status is computed from `new Date()` at render time. We tick a
 *   one-minute interval so the "minutes remaining / until next" copy stays
 *   roughly accurate without re-rendering the entire screen aggressively.
 *   No socket / push — fasting math is local.
 *
 * Tap target:
 *   The whole card is pressable and routes to /profile/edit-field?field=
 *   fasting_mode so the user can change protocol or turn fasting off
 *   without hunting through the profile tab.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  fastingStatus,
  formatDurationCompact,
  formatHour12,
} from '@/lib/fitness/fasting';
import { useProfile } from '@/lib/profile';

export function FastingWindowCard() {
  const { data: profile } = useProfile();

  // Tick once a minute to keep "3h 22m" labels honest. We don't need
  // sub-minute accuracy — the user can read a clock if they want exact.
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const status = fastingStatus(profile, now);
  if (status.kind === 'inactive') return null;

  const onPress = () => {
    // Route into the per-field editor so the user can switch modes or
    // turn fasting off in two taps.
    router.push({ pathname: '/profile/edit-field', params: { field: 'fasting_mode' } });
  };

  if (status.kind === 'eating') {
    const startLabel = formatHour12(status.windowStartHour);
    const endLabel = formatHour12(status.windowEndHour);
    const remaining = formatDurationCompact(status.minutesRemaining);
    return (
      <Pressable onPress={onPress} style={styles.eatingCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eatingTitle}>🟢 Eating window open</Text>
          <Text style={styles.eatingBody}>
            {startLabel} – {endLabel} · {remaining} left
          </Text>
        </View>
        <Text style={styles.eatingChevron}>›</Text>
      </Pressable>
    );
  }

  // Fasting — outside the eating window.
  const nextLabel = formatHour12(status.nextStartHour);
  const until = formatDurationCompact(status.minutesUntilNext);
  return (
    <Pressable onPress={onPress} style={styles.fastingCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.fastingTitle}>🌙 Fasting</Text>
        <Text style={styles.fastingBody}>
          Window opens at {nextLabel} · {until} to go
        </Text>
      </View>
      <Text style={styles.fastingChevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  eatingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: '#ecfdf5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  eatingTitle: { fontSize: 15, fontWeight: '700', color: '#065f46' },
  eatingBody: { fontSize: 13, color: '#047857', marginTop: 2, lineHeight: 18 },
  eatingChevron: { fontSize: 22, color: '#34d399' },

  fastingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  fastingTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  fastingBody: { fontSize: 13, color: '#334155', marginTop: 2, lineHeight: 18 },
  fastingChevron: { fontSize: 22, color: '#94a3b8' },
});
