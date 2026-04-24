/**
 * Calify AI — Progress tab.
 *
 * Three stacked surfaces:
 *   1. Summary stats — current weight, starting weight, delta (kg + %). The
 *      delta is signed and coloured for immediate legibility: green when
 *      trending toward the user's goal direction, amber when moving away.
 *      For a "maintain" goal we don't colour the arrow — any movement is
 *      neutral. Pulls the first + latest measurement rows separately so the
 *      anchor never shifts when the main list paginates.
 *   2. Chart — a pure-RN sparkline of weight over time. No SVG.
 *   3. History — full list of measurement rows, newest first, with every
 *      entered field shown. Delete via long-press → Alert confirmation.
 *
 * The Add button is a full-width primary CTA at the bottom (not a FAB) so
 * new users see it clearly; once the chart fills in they'll be adding less
 * frequently anyway.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WeightChart, type ChartPoint } from '@/components/weight-chart';
import {
  useDeleteMeasurement,
  useFirstMeasurement,
  useLatestMeasurement,
  useMeasurements,
  weightSeries,
  type Measurement,
} from '@/lib/measurements';
import { useProfile } from '@/lib/profile';

export default function ProgressScreen() {
  const { data: profile } = useProfile();
  const measurements = useMeasurements(60);
  const first = useFirstMeasurement();
  const latest = useLatestMeasurement();
  const deleteMutation = useDeleteMeasurement();

  // When the Progress tab regains focus (e.g. after the Add modal dismisses),
  // refetch so the new row appears without the user reloading. Cheap query;
  // react-query de-dupes concurrent requests.
  useFocusEffect(
    useCallback(() => {
      measurements.refetch();
      first.refetch();
      latest.refetch();
      // measurements / first / latest are stable react-query objects; we
      // intentionally re-run on every focus even if deps technically unchanged.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const chartPoints: ChartPoint[] = useMemo(() => {
    const series = weightSeries(measurements.data);
    return series.map((s) => ({ at: s.at, value: s.weightKg }));
  }, [measurements.data]);

  const loading =
    measurements.isLoading || first.isLoading || latest.isLoading;

  const onDelete = (m: Measurement) => {
    Alert.alert(
      'Delete measurement?',
      `From ${new Date(m.measured_at).toLocaleDateString()}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(m.id);
            } catch (e) {
              Alert.alert('Could not delete', (e as Error).message);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={measurements.isRefetching}
            onRefresh={() => {
              measurements.refetch();
              first.refetch();
              latest.refetch();
            }}
          />
        }>
        <Text style={styles.title}>Progress</Text>

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : !latest.data ? (
          <EmptyState />
        ) : (
          <>
            <StatsStrip
              latest={latest.data}
              start={first.data}
              goal={profile?.goal ?? null}
            />
            {chartPoints.length > 1 ? (
              <View style={styles.card}>
                <WeightChart points={chartPoints} label="Weight (kg) over time" />
              </View>
            ) : null}
            <Text style={styles.sectionTitle}>History</Text>
            <View style={styles.list}>
              {measurements.data?.map((m) => (
                <MeasurementRow
                  key={m.id}
                  measurement={m}
                  onLongPress={() => onDelete(m)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={() => router.push('/measurement/add')}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}>
          <Text style={styles.ctaText}>+ Add measurement</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/**
 * Computes and displays: current weight, starting weight, signed delta,
 * colour-coded for alignment with the user's goal.
 *
 * Goal-aware colour:
 *   - 'lose' goal + negative delta   → green (progress)
 *   - 'lose' goal + positive delta   → amber (regression)
 *   - 'gain' goal + positive delta   → green
 *   - 'gain' goal + negative delta   → amber
 *   - 'maintain' or unset            → neutral grey (no judgement)
 */
function StatsStrip({
  latest,
  start,
  goal,
}: {
  latest: Measurement;
  start: Measurement | null | undefined;
  goal: 'lose' | 'maintain' | 'gain' | null;
}) {
  const curr = latest.weight_kg;
  const startKg = start?.weight_kg ?? null;
  const hasBoth = curr != null && startKg != null && start?.id !== latest.id;
  const delta = hasBoth ? curr! - startKg! : null;
  const deltaPct =
    hasBoth && startKg !== 0 ? (delta! / startKg!) * 100 : null;

  let tone: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (delta != null) {
    if (goal === 'lose') tone = delta < 0 ? 'positive' : delta > 0 ? 'negative' : 'neutral';
    else if (goal === 'gain') tone = delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral';
  }

  const toneColor =
    tone === 'positive' ? '#059669' : tone === 'negative' ? '#b45309' : '#6b7280';

  return (
    <View style={styles.statsRow}>
      <StatCard
        label="Current"
        value={curr != null ? `${curr.toFixed(1)} kg` : '—'}
        subtitle={new Date(latest.measured_at).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })}
      />
      <StatCard
        label="Starting"
        value={startKg != null ? `${startKg.toFixed(1)} kg` : '—'}
        subtitle={
          start
            ? new Date(start.measured_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })
            : '—'
        }
      />
      <StatCard
        label="Delta"
        value={
          delta != null
            ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`
            : '—'
        }
        subtitle={
          deltaPct != null
            ? `${deltaPct > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`
            : ''
        }
        accent={toneColor}
      />
    </View>
  );
}

function StatCard({
  label,
  value,
  subtitle,
  accent,
}: {
  label: string;
  value: string;
  subtitle: string;
  accent?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent ? { color: accent } : null]}>{value}</Text>
      <Text style={styles.statSubtitle}>{subtitle}</Text>
    </View>
  );
}

/**
 * One row in the history list. Shows the weight front-and-centre, other
 * metrics in a subtle secondary row. Long-press → delete confirmation —
 * discovery cost is high, but most users never delete, and a permanent
 * trash icon would clutter the common case.
 */
function MeasurementRow({
  measurement,
  onLongPress,
}: {
  measurement: Measurement;
  onLongPress: () => void;
}) {
  const m = measurement;
  const extras: string[] = [];
  if (m.body_fat_pct != null) extras.push(`${m.body_fat_pct}% bf`);
  if (m.waist_cm != null) extras.push(`waist ${m.waist_cm}cm`);
  if (m.chest_cm != null) extras.push(`chest ${m.chest_cm}cm`);
  if (m.hips_cm != null) extras.push(`hips ${m.hips_cm}cm`);
  if (m.arm_cm != null) extras.push(`arm ${m.arm_cm}cm`);
  if (m.thigh_cm != null) extras.push(`thigh ${m.thigh_cm}cm`);

  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowValue}>
          {m.weight_kg != null ? `${m.weight_kg.toFixed(1)} kg` : '—'}
        </Text>
        <Text style={styles.rowDate}>
          {new Date(m.measured_at).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
        {extras.length > 0 ? (
          <Text style={styles.rowExtras} numberOfLines={1}>
            {extras.join(' · ')}
          </Text>
        ) : null}
        {m.notes ? (
          <Text style={styles.rowNotes} numberOfLines={2}>
            {m.notes}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No measurements yet</Text>
      <Text style={styles.emptyBody}>
        Tap <Text style={{ fontWeight: '700' }}>+ Add measurement</Text> to
        log your first weigh-in. The chart and trend come alive from your
        second entry onwards.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, paddingBottom: 32, gap: 14 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  loading: { paddingVertical: 40, alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 18, fontWeight: '700', marginTop: 4, color: '#111827' },
  statSubtitle: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  list: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowPressed: { backgroundColor: '#f9fafb' },
  rowValue: { fontSize: 16, fontWeight: '700', color: '#111827' },
  rowDate: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  rowExtras: { fontSize: 12, color: '#374151', marginTop: 4 },
  rowNotes: { fontSize: 12, color: '#9ca3af', marginTop: 4, fontStyle: 'italic' },
  empty: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
    marginTop: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 8 },
  emptyBody: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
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
  ctaPressed: { opacity: 0.9 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
