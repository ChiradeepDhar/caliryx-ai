/**
 * Calify AI — weekly recap modal.
 *
 * Renders the full-sized `<WeeklyRecapHero />` plus a Share button. Tap
 * Share → the hero is captured as a PNG via `react-native-view-shot`,
 * then handed to the system share sheet via `expo-sharing`.
 *
 * Why view-shot for capture:
 *   - The hero card uses RN primitives (no SVG), so capturing the rendered
 *     view is the only way to get a styled PNG without re-implementing
 *     the layout in canvas.
 *   - Sharing the literal pixels the user just looked at means there's no
 *     "what they saw vs what their friends see" disconnect.
 *
 * Why expo-sharing over a custom message:
 *   - Native share sheet handles all permission edge cases (Photos, Files,
 *     Mail, Instagram, WhatsApp). We don't need to know which app the user
 *     prefers — they pick on the share sheet.
 *
 * Loading guard: we wait for measurements + logs + workouts before
 * rendering the hero, otherwise the captured PNG could ship with "—" in
 * tiles that just hadn't fetched yet.
 */
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { WeeklyRecapHero } from '@/components/weekly-recap-card';
import { buildWeeklyRecap } from '@/lib/analytics/weekly-recap';
import { useFoodLogsRange } from '@/lib/foods';
import { useLatestMeasurement, useMeasurements } from '@/lib/measurements';
import { useProfile } from '@/lib/profile';
import { useAllStrengthSets, useWeekBurn, useWorkouts } from '@/lib/workouts';

export default function WeeklyRecapModal() {
  const { data: profile } = useProfile();
  const measurements = useMeasurements(60);
  const latest = useLatestMeasurement();
  const range = useFoodLogsRange(7);
  const workouts = useWorkouts(40);
  const burn = useWeekBurn(latest.data?.weight_kg ?? null);
  // Phase 2b.7: PR-this-week tile on the hero.
  const strengthSets = useAllStrengthSets();

  // Capture target. We attach a ref to the hero `<View>`; on Share, the
  // ref is passed to view-shot's captureRef which returns a file:// URI.
  const heroRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);

  const recap = useMemo(
    () =>
      buildWeeklyRecap({
        logs: range.data ?? [],
        measurements: measurements.data,
        workouts: workouts.data ?? [],
        profile: profile ?? null,
        strengthSets: strengthSets.data ?? null,
      }),
    [range.data, measurements.data, workouts.data, profile, strengthSets.data],
  );

  const loading =
    measurements.isLoading || range.isLoading || workouts.isLoading;

  const onShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      // Confirm the OS even has a share UI before doing the capture work.
      // Edge case: simulator without a configured share extension.
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert(
          'Sharing unavailable',
          'Your device does not have a share menu configured.',
        );
        return;
      }
      const uri = await captureRef(heroRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Share your week',
        UTI: 'public.png',
      });
    } catch (e) {
      Alert.alert('Could not share', (e as Error).message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.closeBtn}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Weekly recap</Text>
        {/* Spacer so title stays centered without flexbox math */}
        <View style={{ width: 56 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : (
          <>
            <View style={styles.heroWrap}>
              <WeeklyRecapHero
                ref={heroRef}
                recap={recap}
                burnKcal={burn.data?.kcal ?? null}
                goal={profile?.goal ?? null}
                displayName={profile?.display_name ?? null}
              />
            </View>

            <Text style={styles.caption}>
              Tap share to send this card to anyone — Instagram Story,
              WhatsApp, Photos. The image you see above is exactly what
              gets shared.
            </Text>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onShare}
          disabled={loading || sharing}
          style={({ pressed }) => [
            styles.cta,
            (loading || sharing) && styles.ctaDisabled,
            pressed && styles.ctaPressed,
          ]}>
          {sharing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.ctaText}>Share my week</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  closeBtn: { fontSize: 15, color: '#374151', fontWeight: '600', width: 56 },
  title: { fontSize: 17, fontWeight: '700', color: '#111827' },
  scroll: { padding: 20, paddingBottom: 32, alignItems: 'center', gap: 16 },
  heroWrap: {
    // Align the 360-wide hero centrally without forcing the parent ScrollView
    // to clip on smaller phones.
    alignItems: 'center',
    width: '100%',
  },
  caption: {
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  loading: { paddingVertical: 60, alignItems: 'center' },
  footer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    backgroundColor: '#fff',
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaDisabled: { opacity: 0.5 },
  ctaPressed: { opacity: 0.9 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
