/**
 * Calify AI — read-only workout details.
 *
 * Tapped from a finished history row on the Workouts tab. Shows:
 *   - Header (name, date, duration, set/exercise counts).
 *   - Notes if any.
 *   - One section per exercise with its sets in order.
 *
 * Strictly read-only: editing a finished workout is a future feature once
 * we have a "tap set to edit" interaction wired up. Long-press on the
 * tab's history row already covers deletion of the whole workout.
 *
 * If a workout is somehow still active (e.g. the user navigated here from
 * a deep link instead of through the tab), we redirect to the session
 * screen — there's no read-only view of an in-flight workout.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Sparkline, type ChartPoint } from '@/components/sparkline';
import {
  bestEverByExercise,
  liftHistoryPerWorkout,
  prSetIds,
  volumeHistoryPerWorkout,
  type LiftPRSummary,
} from '@/lib/analytics/pr-tracker';
import {
  EXERCISE_CATEGORY_LABEL,
  type Exercise,
  type ExerciseCategory,
} from '@/lib/exercises';
import {
  formatDurationShort,
  groupSetsByExercise,
  useAllStrengthSets,
  useWorkout,
  useWorkoutSets,
  workoutDurationSeconds,
  type WorkoutSetWithExercise,
} from '@/lib/workouts';

export default function WorkoutDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const workoutId = typeof params.id === 'string' ? params.id : null;

  const workoutQ = useWorkout(workoutId);
  const setsQ = useWorkoutSets(workoutId);
  // PR badges (🏆) on set rows — we walk the full strength history (all
  // workouts, all-time) and flag every set that broke a running max for
  // its exercise. Cheap React-Query cache hit if the user already visited
  // the Progress tab this session.
  const allStrengthQ = useAllStrengthSets();

  // If the workout is still active, bounce to the live session screen.
  // Doing this on a useEffect (not inline) so the redirect runs once per
  // mount rather than every render.
  useEffect(() => {
    if (workoutQ.data && !workoutQ.data.ended_at && workoutId) {
      router.replace({ pathname: '/workout/session', params: { id: workoutId } });
    }
  }, [workoutQ.data, workoutId]);

  const groups = useMemo(
    () => groupSetsByExercise(setsQ.data ?? []),
    [setsQ.data],
  );

  /** Set IDs in this workout that broke a PR at the moment they were logged. */
  const prIds = useMemo(
    () => prSetIds(allStrengthQ.data ?? []),
    [allStrengthQ.data],
  );

  /**
   * Lifetime PR summary keyed by exerciseId. Powers the "Lifetime peak"
   * card above each strength section's trajectories. Computed once here
   * (rather than per-section) so the cost of bestEverByExercise is paid
   * exactly once per details-view mount.
   */
  const peakSummaries = useMemo(
    () => bestEverByExercise(allStrengthQ.data ?? []),
    [allStrengthQ.data],
  );

  const totalSets = (setsQ.data ?? []).length;
  const exerciseCount = groups.length;

  const loading = workoutQ.isLoading || setsQ.isLoading;
  const w = workoutQ.data ?? null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Workout</Text>
        <View style={{ width: 60 }} />
      </View>

      {loading ? (
        <View style={styles.loadingFull}>
          <ActivityIndicator />
        </View>
      ) : !w ? (
        <View style={styles.loadingFull}>
          <Text style={styles.muted}>Workout not found.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.workoutName} numberOfLines={2}>
            {w.name}
          </Text>
          <Text style={styles.workoutMeta}>
            {new Date(w.started_at).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
          <View style={styles.statsRow}>
            <Stat
              label="Duration"
              value={
                workoutDurationSeconds(w) != null
                  ? formatDurationShort(workoutDurationSeconds(w)!)
                  : '—'
              }
            />
            <Stat label="Exercises" value={String(exerciseCount)} />
            <Stat label="Sets" value={String(totalSets)} />
          </View>

          {w.notes ? (
            <View style={styles.notesCard}>
              <Text style={styles.notesLabel}>NOTES</Text>
              <Text style={styles.notesBody}>{w.notes}</Text>
            </View>
          ) : null}

          {groups.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                No sets logged in this workout.
              </Text>
            </View>
          ) : (
            groups.map((g) => (
              <ExerciseSection
                key={g.exercise.id}
                exercise={g.exercise}
                sets={g.sets}
                prIds={prIds}
                allStrengthSets={allStrengthQ.data ?? []}
                peakSummary={peakSummaries.get(g.exercise.id)}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function ExerciseSection({
  exercise,
  sets,
  prIds,
  allStrengthSets,
  peakSummary,
}: {
  exercise: Exercise;
  sets: WorkoutSetWithExercise[];
  /** Set IDs that broke a PR. We highlight them with a 🏆 + amber pill. */
  prIds: Set<string>;
  /** All-time strength sets — used to compute this exercise's est. 1RM +
   *  volume trajectories (Phase 2b.8 / 2b.10). */
  allStrengthSets: WorkoutSetWithExercise[];
  /** Lifetime PR snapshot for this exercise — populates the "peak" card
   *  above the trajectories. Undefined when the lift has no logged sets
   *  (then we hide the card entirely). */
  peakSummary?: LiftPRSummary;
}) {
  // Per-workout 1RM trajectory for this lift. Hide the sparkline when the
  // user has only ever logged this exercise once — a single dot isn't a
  // trend, and the empty surface looks broken.
  const oneRMTrajectory = useMemo(() => {
    if (exercise.category !== 'strength') return [];
    return liftHistoryPerWorkout(allStrengthSets, exercise.id);
  }, [allStrengthSets, exercise.id, exercise.category]);

  // Per-workout total-volume trajectory (Phase 2b.10). Same hide-when-<2
  // rule as the 1RM trajectory; the two sparklines either both show or
  // both hide so the layout doesn't get lopsided.
  const volumeTrajectory = useMemo(() => {
    if (exercise.category !== 'strength') return [];
    return volumeHistoryPerWorkout(allStrengthSets, exercise.id);
  }, [allStrengthSets, exercise.id, exercise.category]);

  const oneRMPoints: ChartPoint[] = useMemo(
    () => oneRMTrajectory.map((p) => ({ at: p.at, value: p.est1RM })),
    [oneRMTrajectory],
  );
  const volumePoints: ChartPoint[] = useMemo(
    () => volumeTrajectory.map((p) => ({ at: p.at, value: p.totalVolumeKg })),
    [volumeTrajectory],
  );

  // Color the 1RM curve green when the latest session ties or exceeds the
  // lifetime peak — wordless "you're on top" cue without separate badge.
  const showSparklines = oneRMPoints.length >= 2;
  const oneRMPeak =
    oneRMPoints.length > 0
      ? Math.max(...oneRMPoints.map((p) => p.value))
      : 0;
  const oneRMLast =
    oneRMPoints.length > 0
      ? oneRMPoints[oneRMPoints.length - 1].value
      : 0;
  const oneRMColor =
    showSparklines && oneRMLast >= oneRMPeak ? '#059669' /* green */ : '#111827';

  // Volume curve gets a constant indigo so the eye reads it as a
  // distinct axis from the 1RM curve, not a continuation of it.
  // Indigo (#4f46e5) ≠ green (#059669) ≠ amber (#f59e0b PR pill) so the
  // three signals on this section read as three separate stories.
  const volumeColor = '#4f46e5';
  const volumePeak =
    volumePoints.length > 0
      ? Math.max(...volumePoints.map((p) => p.value))
      : 0;
  const volumeLast =
    volumePoints.length > 0
      ? volumePoints[volumePoints.length - 1].value
      : 0;
  // Volume trend tone: this session HIT or EXCEEDED lifetime peak →
  // bold (we leave the indigo as-is since it's already distinct);
  // dropped >25% off peak → annotate "off peak" in the stats line so the
  // user sees the regression. We don't recolour the curve itself for the
  // off-peak case because two colour-coded curves stacked is visually
  // noisy. Stats line is enough.
  const volumeOffPeak =
    showSparklines && volumePeak > 0 && volumeLast / volumePeak < 0.75;

  const showPeakCard =
    exercise.category === 'strength' && peakSummary != null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} numberOfLines={1}>
        {exercise.name}
      </Text>
      <Text style={styles.sectionMeta}>
        {EXERCISE_CATEGORY_LABEL[exercise.category]}
        {exercise.equipment ? ` · ${exercise.equipment}` : ''}
      </Text>

      {/* Lifetime peak summary (Phase 2b.10) — answers "what's your best
          ever on this lift?" in one row before showing the trajectories.
          Strength-only; hidden when the lift has no recorded best yet. */}
      {showPeakCard && peakSummary ? (
        <View style={styles.peakCard}>
          <Text style={styles.peakLabel}>LIFETIME PEAK</Text>
          <Text style={styles.peakLine} numberOfLines={1}>
            <Text style={styles.peakNumber}>
              {formatKg(peakSummary.bestWeightKg)} kg
            </Text>
            <Text style={styles.peakDim}> × </Text>
            <Text style={styles.peakNumber}>
              {peakSummary.bestWeightReps}
            </Text>
            <Text style={styles.peakDim}>{'  ·  '}</Text>
            <Text style={styles.peakDim}>est. 1RM </Text>
            <Text style={styles.peakNumber}>
              {formatKg(peakSummary.est1RM)} kg
            </Text>
            <Text style={styles.peakDim}>{'  ·  '}</Text>
            <Text style={styles.peakDim}>best volume </Text>
            <Text style={styles.peakNumber}>
              {formatKg(peakSummary.bestVolumeKg)} kg
            </Text>
          </Text>
        </View>
      ) : null}

      {/* 1RM trend sparkline (Phase 2b.8). */}
      {showSparklines ? (
        <View style={styles.trajectoryWrap}>
          <View style={styles.trajectoryHeader}>
            <Text style={styles.trajectoryLabel}>EST. 1RM TREND</Text>
            <Text style={styles.trajectoryStats}>
              {`${oneRMPoints.length} session${oneRMPoints.length === 1 ? '' : 's'} · peak ${oneRMPeak.toFixed(1)} kg`}
            </Text>
          </View>
          <Sparkline
            points={oneRMPoints}
            compact
            color={oneRMColor}
            height={32}
            valueSuffix=" kg"
            valueFormatter={(n) => n.toFixed(1)}
          />
        </View>
      ) : null}

      {/* Volume trend sparkline (Phase 2b.10). Renders only when the 1RM
          one renders, so the section either shows both stacked or
          neither — keeps the layout balanced. */}
      {showSparklines && volumePoints.length >= 2 ? (
        <View style={styles.trajectoryWrap}>
          <View style={styles.trajectoryHeader}>
            <Text style={styles.trajectoryLabel}>VOLUME TREND</Text>
            <Text style={styles.trajectoryStats}>
              {`peak ${formatKg(volumePeak)} kg${volumeOffPeak ? ' · off peak' : ''}`}
            </Text>
          </View>
          <Sparkline
            points={volumePoints}
            compact
            color={volumeColor}
            height={32}
            valueSuffix=" kg"
            valueFormatter={formatKg}
          />
        </View>
      ) : null}

      <View style={styles.setsTable}>
        {sets.map((s) => {
          const isPR = prIds.has(s.id);
          return (
            <View
              key={s.id}
              style={[styles.setRow, isPR && styles.setRowPR]}>
              <Text style={styles.setIndex}>{s.set_index}</Text>
              <Text style={styles.setSummary} numberOfLines={1}>
                {summariseSet(s, exercise.category)}
              </Text>
              {isPR ? (
                <View style={styles.prPill}>
                  <Text style={styles.prPillText}>🏆 PR</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Compact kg formatter used by the peak card + volume stats. Round to 1
 * decimal, strip trailing .0 if the result is whole, and apply locale-
 * aware grouping for large volumes (e.g. "1,200 kg" not "1200 kg").
 */
function formatKg(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString()
    : rounded.toFixed(1);
}

/**
 * Same shape as the session screen's row formatter (kept duplicated rather
 * than abstracted because the session uses inline state and the details
 * screen is purely render — a shared helper would force both into a less
 * natural shape).
 */
function summariseSet(
  s: WorkoutSetWithExercise,
  category: ExerciseCategory,
): string {
  const parts: string[] = [];
  if (category === 'strength') {
    if (s.reps != null && s.weight_kg != null) {
      parts.push(`${s.reps} \u00d7 ${s.weight_kg} kg`);
    } else if (s.reps != null) {
      parts.push(`${s.reps} reps`);
    } else if (s.weight_kg != null) {
      parts.push(`${s.weight_kg} kg`);
    }
    if (s.rpe != null) parts.push(`RPE ${s.rpe}`);
  } else if (category === 'cardio') {
    if (s.distance_m != null) parts.push(`${(s.distance_m / 1000).toFixed(2)} km`);
    if (s.duration_s != null) parts.push(formatDurationShort(s.duration_s));
  } else {
    if (s.duration_s != null) parts.push(formatDurationShort(s.duration_s));
    if (s.reps != null) parts.push(`${s.reps} reps`);
    if (s.distance_m != null) parts.push(`${(s.distance_m / 1000).toFixed(2)} km`);
    if (s.weight_kg != null) parts.push(`${s.weight_kg} kg`);
  }
  if (s.notes) parts.push(s.notes);
  return parts.length ? parts.join(' \u00b7 ') : 'logged';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  loadingFull: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { color: '#6b7280' },

  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancel: { fontSize: 15, color: '#6b7280', width: 60 },
  title: { fontSize: 17, fontWeight: '700' },

  container: { padding: 20, paddingBottom: 48, gap: 14 },
  workoutName: { fontSize: 26, fontWeight: '700', color: '#111827' },
  workoutMeta: { fontSize: 14, color: '#6b7280', marginTop: -8 },

  statsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  stat: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 14,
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

  notesCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  notesBody: { fontSize: 14, color: '#111827', lineHeight: 20 },

  section: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  sectionMeta: { fontSize: 12, color: '#6b7280' },
  // Phase 2b.10 lifetime-peak summary card — answers "what's your best
  // ever on this lift" in one line above the trajectories.
  peakCard: {
    backgroundColor: '#fffbeb', // very pale amber, kin to the PR pill
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  peakLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400e',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  peakLine: { fontSize: 13, color: '#78350f', lineHeight: 18 },
  peakNumber: { fontWeight: '800', color: '#451a03' },
  peakDim: { color: '#92400e' },

  // Phase 2b.8 inline sparkline — slot above the set table so the curve
  // sits between the lift name and the rep log, reading top-down as
  // "what is this lift / how is it trending / what did we do today".
  trajectoryWrap: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  trajectoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trajectoryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  trajectoryStats: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '600',
  },
  setsTable: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    paddingVertical: 4,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 12,
  },
  // PR row gets a faint amber wash so 🏆 sets are visible at a glance
  // without making the whole table noisy.
  setRowPR: { backgroundColor: '#fef3c7' },
  setIndex: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9ca3af',
    width: 18,
    textAlign: 'center',
  },
  setSummary: { fontSize: 14, color: '#111827', flex: 1 },
  prPill: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  prPillText: { fontSize: 11, fontWeight: '800', color: '#fff' },

  empty: {
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  emptyText: { fontSize: 14, color: '#6b7280', textAlign: 'center' },
});
