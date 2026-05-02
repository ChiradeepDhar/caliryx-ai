/**
 * Calify AI — Workouts tab.
 *
 * Three stacked surfaces:
 *   1. Active-workout banner — only when an unfinished session exists
 *      (ended_at IS NULL). Tapping resumes the session modal. Users can
 *      force-quit mid-workout and the banner brings them right back.
 *   2. "Start workout" primary CTA — bottom of screen so new users always
 *      see it. Uses the same button language as Progress' "+ Add".
 *   3. History list — most recent 40 workouts, newest first. Each row shows
 *      name, date, duration, set count. Long-press → delete confirmation
 *      (matches the pattern used on Progress + Nutrition tabs).
 *
 * History rows are tappable to open the read-only details screen. A
 * workout with zero sets never appears here because useEndWorkout auto-
 * cleans empties.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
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

import { TemplatesRail } from '@/components/templates-rail';
import { useWorkoutSessionStore } from '@/lib/stores/workout-session';
import {
  formatDurationShort,
  useActiveWorkout,
  useDeleteWorkout,
  useLastWorkoutExercises,
  useStartWorkout,
  useWorkouts,
  workoutDurationSeconds,
  type Workout,
} from '@/lib/workouts';

export default function WorkoutsScreen() {
  const workouts = useWorkouts(40);
  const active = useActiveWorkout();
  const lastWorkout = useLastWorkoutExercises();
  const startMutation = useStartWorkout();
  const deleteMutation = useDeleteWorkout();

  // Refetch on tab focus so a workout ended in the session modal (which
  // closes by popping back here) is immediately reflected in history +
  // clears the active banner. react-query de-dupes concurrent refetches.
  useFocusEffect(
    useCallback(() => {
      workouts.refetch();
      active.refetch();
      lastWorkout.refetch();
      // Stable react-query objects — intentionally ignore dep warning to
      // re-run on every focus.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const onStart = async () => {
    try {
      // Mutation's active-check returns the existing unfinished row if one
      // exists, so tapping Start always opens the right session.
      const w = await startMutation.mutateAsync({});
      router.push({ pathname: '/workout/session', params: { id: w.id } });
    } catch (e) {
      Alert.alert('Could not start workout', (e as Error).message);
    }
  };

  const onResume = () => {
    if (!active.data) return;
    router.push({ pathname: '/workout/session', params: { id: active.data.id } });
  };

  const onRepeatLast = async () => {
    if (!lastWorkout.data) return;
    try {
      // Reset the pending store first so cards from a previously-aborted
      // session don't leak into this one. Then prime it with the same
      // exercises (in order) from the last completed workout.
      const store = useWorkoutSessionStore.getState();
      store.reset();
      for (const ex of lastWorkout.data.exercises) {
        store.addPending(ex);
      }
      // Inherit the previous workout's name as a sensible default. The
      // user can rename it from the session header.
      const w = await startMutation.mutateAsync({
        name: lastWorkout.data.workout.name,
      });
      router.push({ pathname: '/workout/session', params: { id: w.id } });
    } catch (e) {
      Alert.alert('Could not start workout', (e as Error).message);
    }
  };

  const onOpen = (w: Workout) => {
    // Unfinished = resume in session mode; finished = read-only details.
    if (!w.ended_at) {
      router.push({ pathname: '/workout/session', params: { id: w.id } });
    } else {
      router.push({ pathname: '/workout/details', params: { id: w.id } });
    }
  };

  const onDelete = (w: Workout) => {
    Alert.alert(
      'Delete workout?',
      `"${w.name}" from ${new Date(w.started_at).toLocaleDateString()}. All sets will be removed. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(w.id);
            } catch (e) {
              Alert.alert('Could not delete', (e as Error).message);
            }
          },
        },
      ],
    );
  };

  const loading = workouts.isLoading || active.isLoading;
  const history = workouts.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={workouts.isRefetching}
            onRefresh={() => {
              workouts.refetch();
              active.refetch();
            }}
          />
        }>
        <Text style={styles.title}>Workouts</Text>

        {active.data ? (
          <ActiveWorkoutBanner workout={active.data} onResume={onResume} />
        ) : null}

        {/* Templates rail — saved plans the user picks to start a pre-
            populated session. Slotted between the active banner and the
            repeat-last shortcut so users with a routine library see them
            first; the dashed "+" CTA on the rail handles the empty state
            for users with none. Hidden when an active workout is in flight
            since "start a new one" doesn't compose with "resume the
            current one". */}
        {!active.data ? <TemplatesRail /> : null}

        {/* Smart-shelf "repeat last workout" — only renders when there's
            a completed workout AND no active session. When active, the
            resume banner above is the only sensible CTA. */}
        {!active.data && lastWorkout.data && lastWorkout.data.exercises.length > 0 ? (
          <RepeatLastBanner
            workoutName={lastWorkout.data.workout.name}
            exerciseCount={lastWorkout.data.exercises.length}
            onPress={onRepeatLast}
            disabled={startMutation.isPending}
          />
        ) : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : history.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <Text style={styles.sectionTitle}>History</Text>
            <View style={styles.list}>
              {history.map((w) => (
                <WorkoutRow
                  key={w.id}
                  workout={w}
                  onPress={() => onOpen(w)}
                  onLongPress={() => onDelete(w)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onStart}
          disabled={startMutation.isPending}
          style={({ pressed }) => [
            styles.cta,
            pressed && styles.ctaPressed,
            startMutation.isPending && styles.ctaDisabled,
          ]}>
          <Text style={styles.ctaText}>
            {active.data ? 'Resume workout' : '+ Start workout'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/**
 * Visible only when a workout is mid-flight. Amber-ish accent to draw the
 * eye — "you left something running." Tappable whole-row; the primary CTA
 * at the bottom also routes to resume for users who scroll past.
 */
function ActiveWorkoutBanner({
  workout,
  onResume,
}: {
  workout: Workout;
  onResume: () => void;
}) {
  const startedAgo = timeAgo(new Date(workout.started_at));
  return (
    <Pressable
      onPress={onResume}
      style={({ pressed }) => [styles.banner, pressed && styles.bannerPressed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.bannerLabel}>UNFINISHED SESSION</Text>
        <Text style={styles.bannerTitle} numberOfLines={1}>
          {workout.name}
        </Text>
        <Text style={styles.bannerSub}>Started {startedAgo} — tap to resume</Text>
      </View>
      <Text style={styles.bannerChevron}>›</Text>
    </Pressable>
  );
}

/**
 * Smart-shelf banner: "Repeat last workout".
 *
 * Tapping starts a new workout pre-populated with the exact exercise list
 * (in order) from the most recent ended session. Set values are NOT
 * pre-filled — the user does fresh sets. This is intentional: pre-filling
 * reps/weight would let users tap-tap-tap-tap their way through a "logged"
 * workout they didn't actually do, which silently corrupts every downstream
 * analytics signal (volume trend, PR detection, recovery score).
 *
 * Visual differs from the amber "unfinished session" banner — green-ish
 * accent, "shortcut" framing instead of "warning".
 */
function RepeatLastBanner({
  workoutName,
  exerciseCount,
  onPress,
  disabled,
}: {
  workoutName: string;
  exerciseCount: number;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.repeatBanner,
        pressed && styles.repeatBannerPressed,
        disabled && styles.repeatBannerDisabled,
      ]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.repeatLabel}>QUICK START</Text>
        <Text style={styles.repeatTitle} numberOfLines={1}>
          Repeat: {workoutName}
        </Text>
        <Text style={styles.repeatSub}>
          {exerciseCount} {exerciseCount === 1 ? 'exercise' : 'exercises'} pre-loaded · log fresh sets
        </Text>
      </View>
      <Text style={styles.repeatChevron}>›</Text>
    </Pressable>
  );
}

/**
 * One history row. Renders the workout name, the date, the duration, and a
 * compact notes snippet. Tap to open details, long-press to delete.
 *
 * We deliberately do NOT do a per-row set-count query here (N+1 disaster);
 * set counts come with details when the user opens them.
 */
function WorkoutRow({
  workout,
  onPress,
  onLongPress,
}: {
  workout: Workout;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const duration = workoutDurationSeconds(workout);
  const meta: string[] = [
    new Date(workout.started_at).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
  ];
  if (duration != null) meta.push(formatDurationShort(duration));
  else if (!workout.ended_at) meta.push('in progress');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {workout.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {meta.join(' · ')}
        </Text>
        {workout.notes ? (
          <Text style={styles.rowNotes} numberOfLines={2}>
            {workout.notes}
          </Text>
        ) : null}
      </View>
      <Text style={styles.rowChevron}>›</Text>
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No workouts yet</Text>
      <Text style={styles.emptyBody}>
        Tap <Text style={{ fontWeight: '700' }}>Start workout</Text> to log
        your first session. Pick from the library or create your own exercise.
      </Text>
    </View>
  );
}

/**
 * Short relative time (just now / Xm ago / Xh ago / Xd ago). Not a full
 * library — we only need coarse resolution for the banner header.
 */
function timeAgo(d: Date): string {
  const ms = Date.now() - d.getTime();
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 45) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const dDays = Math.floor(h / 24);
  return `${dDays}d ago`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, paddingBottom: 32, gap: 14 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  loading: { paddingVertical: 40, alignItems: 'center' },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderLeftWidth: 4,
    borderLeftColor: '#d97706',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  bannerPressed: { opacity: 0.85 },
  bannerLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#b45309',
    letterSpacing: 0.6,
  },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 2 },
  bannerSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  bannerChevron: { fontSize: 22, color: '#b45309', fontWeight: '400' },

  // Repeat-last banner — green-ish "shortcut" framing distinct from the
  // amber "unfinished session" banner above. Same row layout so the eye
  // groups them as related controls.
  repeatBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    borderLeftWidth: 4,
    borderLeftColor: '#059669',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  repeatBannerPressed: { opacity: 0.85 },
  repeatBannerDisabled: { opacity: 0.5 },
  repeatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
    letterSpacing: 0.6,
  },
  repeatTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 2 },
  repeatSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  repeatChevron: { fontSize: 22, color: '#047857', fontWeight: '400' },

  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  list: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 8,
  },
  rowPressed: { backgroundColor: '#f9fafb' },
  rowTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  rowMeta: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  rowNotes: { fontSize: 12, color: '#9ca3af', marginTop: 4, fontStyle: 'italic' },
  rowChevron: { fontSize: 22, color: '#9ca3af', fontWeight: '400' },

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
    maxWidth: 300,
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
  ctaDisabled: { opacity: 0.5 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
