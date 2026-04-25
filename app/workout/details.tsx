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

import {
  EXERCISE_CATEGORY_LABEL,
  type Exercise,
  type ExerciseCategory,
} from '@/lib/exercises';
import {
  formatDurationShort,
  groupSetsByExercise,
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
              <ExerciseSection key={g.exercise.id} exercise={g.exercise} sets={g.sets} />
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
}: {
  exercise: Exercise;
  sets: WorkoutSetWithExercise[];
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} numberOfLines={1}>
        {exercise.name}
      </Text>
      <Text style={styles.sectionMeta}>
        {EXERCISE_CATEGORY_LABEL[exercise.category]}
        {exercise.equipment ? ` · ${exercise.equipment}` : ''}
      </Text>
      <View style={styles.setsTable}>
        {sets.map((s) => (
          <View key={s.id} style={styles.setRow}>
            <Text style={styles.setIndex}>{s.set_index}</Text>
            <Text style={styles.setSummary} numberOfLines={1}>
              {summariseSet(s, exercise.category)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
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
  setIndex: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9ca3af',
    width: 18,
    textAlign: 'center',
  },
  setSummary: { fontSize: 14, color: '#111827', flex: 1 },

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
