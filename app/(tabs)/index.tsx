import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EnergyBalanceCard } from '@/components/energy-balance-card';
import { FriendActivityRail } from '@/components/friend-activity-rail';
import { CompactStreakBadge } from '@/components/streak-badge';
import { WeeklyRecapBanner } from '@/components/weekly-recap-card';
import { buildWeeklyRecap } from '@/lib/analytics/weekly-recap';
import { useAuth } from '@/lib/auth';
import { useDailyFoodLogs, useFoodLogsRange } from '@/lib/foods';
import { useLatestMeasurement, useMeasurements } from '@/lib/measurements';
import { MEAL_LABEL, macrosForLog, totalsForDay } from '@/lib/nutrition/totals';
import { useProfile } from '@/lib/profile';
import {
  useAllStrengthSets,
  useTodayBurn,
  useWeekBurn,
  useWorkouts,
} from '@/lib/workouts';

export default function HomeScreen() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const { data: logs } = useDailyFoodLogs();
  // Range data drives the compact streak pill at the top. 14 days is the
  // same window the Nutrition + Progress tabs use, so the number stays
  // consistent across surfaces.
  const { data: rangeLogs } = useFoodLogsRange(14);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const firstName =
    profile?.display_name?.split(' ')[0] ??
    user?.user_metadata?.full_name?.split(' ')[0] ??
    user?.email?.split('@')[0];

  const calGoal = profile?.daily_calorie_goal ?? 0;
  const proteinGoal = profile?.protein_goal_g ?? 0;
  const carbsGoal = profile?.carbs_goal_g ?? 0;
  const fatGoal = profile?.fat_goal_g ?? 0;

  // Real daily totals, computed from today's food_log rows (same hook the
  // Nutrition tab uses — react-query de-dupes the single network trip).
  const totals = useMemo(() => totalsForDay(logs ?? []), [logs]);

  // Latest weigh-in feeds the MET-based burn estimator. Falls back inside
  // the estimator to 70 kg when no measurements exist (brand-new user
  // who skipped the onboarding seed weight is unlikely, but safe).
  const { data: latestMeasurement } = useLatestMeasurement();
  const { data: burn } = useTodayBurn(latestMeasurement?.weight_kg ?? null);

  // Weekly recap banner — uses the same hooks as the recap modal so
  // react-query de-dupes the network round-trips. Measurements + workouts
  // were not previously fetched on Home; the cache is shared with the
  // Progress + Workouts tabs so the cost is paid once across the app.
  const { data: measurements } = useMeasurements(60);
  const { data: weekWorkouts } = useWorkouts(40);
  const { data: weekBurn } = useWeekBurn(latestMeasurement?.weight_kg ?? null);
  // Phase 2b.7: feed strength history into the recap so the banner can
  // count this week's PRs. Cache shared with Progress + workout details.
  const { data: strengthSets } = useAllStrengthSets();
  const recap = useMemo(
    () =>
      buildWeeklyRecap({
        logs: rangeLogs ?? [],
        measurements,
        workouts: weekWorkouts ?? [],
        profile: profile ?? null,
        strengthSets,
      }),
    [rangeLogs, measurements, weekWorkouts, profile, strengthSets],
  );

  const recent = useMemo(() => (logs ?? []).slice(-3).reverse(), [logs]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.date}>{today}</Text>
        <View style={styles.greetingRow}>
          <Text style={styles.greeting}>Hi {firstName ?? 'there'} 👋</Text>
          {/* Compact streak pill hides itself when streak is 0, so no layout
              shift for brand-new users. */}
          <CompactStreakBadge logs={rangeLogs ?? []} />
        </View>

        {/* Live energy balance — replaces the old static "calories today"
            card. Adds today's workout burn on top of the base goal so the
            target widens on training days. See components/energy-balance-card.tsx. */}
        <EnergyBalanceCard
          baseTargetKcal={calGoal}
          intakeKcal={Math.round(totals.calories)}
          burnKcal={burn?.kcal ?? 0}
          workoutCount={burn?.workoutCount ?? 0}
        />

        {/* Weekly recap entry. Banner hides itself when the week is empty
            (no logs / no workouts / no weigh-ins) so brand-new users don't
            see "0 / 0 / 0". Tapping opens the share-ready hero modal. */}
        <WeeklyRecapBanner
          recap={recap}
          burnKcal={weekBurn?.kcal ?? null}
          goal={profile?.goal ?? null}
          onPress={() => router.push('/recap')}
        />

        {/* Phase 2c.4 — Friend activity preview. Top 3 recent posts (own +
            accepted-friend) shown as compact cards. Hides entirely when
            empty so brand-new users / cardio-only solo users don't see
            an orphan section. Reuses useFeedPosts so the feed modal
            opens warm. */}
        <FriendActivityRail />

        <View style={styles.row}>
          <MacroCard
            label="Protein"
            eaten={totals.proteinG}
            goal={proteinGoal}
            accent="#059669"
          />
          <MacroCard
            label="Carbs"
            eaten={totals.carbsG}
            goal={carbsGoal}
            accent="#d97706"
          />
          <MacroCard label="Fat" eaten={totals.fatG} goal={fatGoal} accent="#7c3aed" />
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Today&apos;s log</Text>
          <Pressable onPress={() => router.push('/(tabs)/nutrition')} hitSlop={8}>
            <Text style={styles.linkText}>View all</Text>
          </Pressable>
        </View>

        {recent.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No entries yet.</Text>
            <Text style={styles.emptyHint}>Tap the Nutrition tab to log a meal.</Text>
          </View>
        ) : (
          <View style={styles.logs}>
            {recent.map((log) => {
              const m = macrosForLog(log);
              return (
                <View key={log.id} style={styles.logRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logName} numberOfLines={1}>
                      {log.food.name}
                    </Text>
                    <Text style={styles.logSub} numberOfLines={1}>
                      {MEAL_LABEL[log.meal_type]} · {Number(log.servings)} ×{' '}
                      {log.food.serving_description ??
                        `${log.food.serving_size_g} g`}
                    </Text>
                  </View>
                  <Text style={styles.logCal}>{Math.round(m.calories)} kcal</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function MacroCard({
  label,
  eaten,
  goal,
  accent,
}: {
  label: string;
  eaten: number;
  goal: number;
  accent: string;
}) {
  const pct = goal > 0 ? Math.min(100, (eaten / goal) * 100) : 0;
  return (
    <View style={[styles.card, styles.macroCard]}>
      <View style={[styles.macroDot, { backgroundColor: accent }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>
        {eaten}g / {goal}g
      </Text>
      <View style={[styles.progressTrack, { marginTop: 8 }]}>
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, gap: 14 },
  date: { fontSize: 13, color: '#6b7280', marginBottom: -6 },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  greeting: { fontSize: 28, fontWeight: '700', flexShrink: 1 },
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  // progressTrack/Fill survive — used by the inline MacroCard below.
  // The static "Calories today" card was removed; the EnergyBalanceCard
  // component owns its own internal styles.
  progressTrack: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#111827' },
  row: { flexDirection: 'row', gap: 10 },
  macroCard: { flex: 1, padding: 14 },
  macroDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 6 },
  macroLabel: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  macroValue: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  linkText: { fontSize: 14, color: '#6b7280', fontWeight: '600' },
  emptyState: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  emptyHint: { fontSize: 13, color: '#9ca3af', marginTop: 4 },
  logs: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 10,
  },
  logName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  logSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  logCal: { fontSize: 14, fontWeight: '700', color: '#111827' },
});
