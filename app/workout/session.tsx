/**
 * Calify AI — live workout session screen.
 *
 * The "logging" screen of the workout flow. Renders one card per exercise
 * the user has selected in this session, with their saved sets above and a
 * draft input row below for the next set. Tapping save commits the set to
 * Postgres via useAddSet; the row joins the table above and the draft
 * clears for the next entry.
 *
 * Card sources are merged from two places:
 *   1. workout_sets (server) → groupSetsByExercise → exercise rows that
 *      have at least one logged set.
 *   2. zustand session store → exercises picked but not yet committed.
 *      Once their first set saves, they appear in #1 too — render dedupes.
 *
 * "End workout" runs the cleanup logic in useEndWorkout: zero-set workouts
 * are deleted outright; otherwise ended_at is stamped. Cancel/back simply
 * dismisses the screen — the workout stays unfinished and the Workouts tab
 * surfaces the resume banner.
 *
 * Per-category field shape:
 *   - strength: reps + weight (kg) + RPE
 *   - cardio:   duration (min) + distance (km)
 *   - mobility: duration (min) + reps
 *   - sport:    duration (min)
 *   - other:    reps + weight + duration + distance (kitchen sink)
 *
 * Conversions at save time:
 *   - minutes → seconds (× 60, rounded)
 *   - km      → metres  (× 1000, rounded)
 */
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import {
  detectNewPRs,
  formatPRLine,
} from '@/lib/analytics/pr-tracker';
import { formatPRPostBody, useCreatePost } from '@/lib/posts';
import {
  EXERCISE_CATEGORY_LABEL,
  type Exercise,
  type ExerciseCategory,
} from '@/lib/exercises';
import { useWorkoutSessionStore } from '@/lib/stores/workout-session';
import { formatZodError } from '@/lib/validation/schemas';
import {
  formatDurationShort,
  groupSetsByExercise,
  useAddSet,
  useAllStrengthSets,
  useDeleteSet,
  useEndWorkout,
  useUpdateWorkout,
  useWorkout,
  useWorkoutSets,
  type WorkoutSetWithExercise,
} from '@/lib/workouts';

// iOS Done bar accessory id — every numeric-pad input uses this so the
// keyboard always has a dismiss button.
const DONE_ACCESSORY_ID = 'workout-session-done';

type FieldKey = 'reps' | 'weight_kg' | 'duration_min' | 'distance_km' | 'rpe';

/** Which input fields each category surfaces, in display order. */
function fieldsForCategory(c: ExerciseCategory): FieldKey[] {
  switch (c) {
    case 'strength':
      return ['reps', 'weight_kg', 'rpe'];
    case 'cardio':
      return ['duration_min', 'distance_km'];
    case 'mobility':
      return ['duration_min', 'reps'];
    case 'sport':
      return ['duration_min'];
    case 'other':
    default:
      return ['reps', 'weight_kg', 'duration_min', 'distance_km'];
  }
}

type Draft = Partial<Record<FieldKey, string>>;

export default function SessionScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const workoutId = typeof params.id === 'string' ? params.id : null;

  const workoutQ = useWorkout(workoutId);
  const setsQ = useWorkoutSets(workoutId);
  const updateMutation = useUpdateWorkout();
  const endMutation = useEndWorkout();
  // All-time strength history powers the save-time PR celebration. We snapshot
  // the data here (not inside onEnd) so the comparison runs against the
  // history *as it was before* the End-tap, not the post-invalidation refetch.
  const allStrengthQ = useAllStrengthSets();
  // Phase 2c.3 — auto-share PRs to the social feed when the user opts in
  // from the celebration Alert. Mutation is fire-and-forget from onEnd's
  // perspective: a failed post must not block the workout from ending.
  const createPost = useCreatePost();

  const pending = useWorkoutSessionStore((s) => s.pending);
  const removePending = useWorkoutSessionStore((s) => s.removePending);
  const resetSession = useWorkoutSessionStore((s) => s.reset);

  // Local copy of the workout name so the rename input is responsive. We
  // commit on blur (not every keystroke) to avoid a write per character.
  const [name, setName] = useState('');
  useEffect(() => {
    if (workoutQ.data?.name && name === '') setName(workoutQ.data.name);
    // Only initialise once on first load — subsequent writes are local.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutQ.data?.id]);

  // When a pending exercise's first set commits, the server data reflects
  // it. Drop it from the pending list so the card de-dupes.
  const groups = useMemo(() => groupSetsByExercise(setsQ.data ?? []), [setsQ.data]);
  useEffect(() => {
    const committedIds = new Set(groups.map((g) => g.exercise.id));
    for (const p of pending) {
      if (committedIds.has(p.id)) removePending(p.id);
    }
  }, [groups, pending, removePending]);

  // Render order: committed exercises (in insertion order) followed by
  // pending exercises that haven't logged a set yet.
  const cards = useMemo(() => {
    const committedIds = new Set(groups.map((g) => g.exercise.id));
    const fromPending = pending
      .filter((p) => !committedIds.has(p.id))
      .map((p) => ({ exercise: p, sets: [] as WorkoutSetWithExercise[] }));
    return [...groups, ...fromPending];
  }, [groups, pending]);

  const onRenameBlur = () => {
    if (!workoutId) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed === workoutQ.data?.name) return;
    updateMutation
      .mutateAsync({ id: workoutId, patch: { name: trimmed } })
      .catch((e) => {
        // Non-fatal — surface but don't block. The user can keep logging.
        Alert.alert('Could not rename workout', formatZodError(e));
      });
  };

  const onAddExercise = () => {
    router.push('/workout/exercise-picker');
  };

  const onEnd = () => {
    if (!workoutId) return;
    Alert.alert(
      'End workout?',
      'You can always start a new one. Empty workouts are discarded automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End',
          style: 'default',
          onPress: async () => {
            try {
              // Snapshot PR comparison BEFORE the mutation runs.
              // useEndWorkout invalidates allStrengthSets on success; if we
              // computed after the await, we'd be comparing the workout to
              // itself.
              const allStrength = allStrengthQ.data ?? [];
              const currentSets = setsQ.data ?? [];
              const priorSets = allStrength.filter(
                (s) => s.workout_id !== workoutId,
              );

              const result = await endMutation.mutateAsync(workoutId);
              resetSession();

              // useEndWorkout returns null when the workout was empty (cleanup
              // path). No PR celebration on empty workouts — there are no
              // sets to celebrate.
              if (result != null) {
                const prs = detectNewPRs({ priorSets, currentSets });
                if (prs.length > 0) {
                  // Celebrate before dismissing so the Alert isn't lost in
                  // the modal-stack unmount. Haptic first, copy second.
                  try {
                    Haptics.notificationAsync(
                      Haptics.NotificationFeedbackType.Success,
                    );
                  } catch {
                    /* haptics unsupported — silently skip */
                  }
                  const lines = prs.map(formatPRLine).join('\n\n');
                  Alert.alert(
                    prs.length === 1
                      ? '🏆 New PR!'
                      : `🏆 ${prs.length} new PRs!`,
                    lines,
                    [
                      // "Just for me" is the cancel-style path so a quick
                      // tap (or hardware back on Android) doesn't accidentally
                      // share. Default-style "Share with friends" is the
                      // bold action — visible but never the auto-fired one.
                      {
                        text: 'Just for me',
                        style: 'cancel',
                        onPress: () => router.dismissAll(),
                      },
                      {
                        text: 'Share with friends',
                        style: 'default',
                        onPress: async () => {
                          // Build a friend-facing post body distinct from the
                          // in-app celebration copy. ref_id links the post
                          // back to the workout for future "tap post → see
                          // workout" navigation (Phase 4).
                          const body = formatPRPostBody(prs);
                          if (!body) {
                            router.dismissAll();
                            return;
                          }
                          try {
                            await createPost.mutateAsync({
                              body,
                              kind: 'workout',
                              ref_id: workoutId,
                            });
                          } catch (e) {
                            // Failed post must not block the workout from
                            // ending. Surface the error but proceed.
                            Alert.alert(
                              'Could not share',
                              (e as Error).message,
                            );
                          } finally {
                            router.dismissAll();
                          }
                        },
                      },
                    ],
                    { cancelable: false },
                  );
                  return;
                }
              }
              router.dismissAll();
            } catch (e) {
              Alert.alert('Could not end workout', (e as Error).message);
            }
          },
        },
      ],
    );
  };

  const onCancel = () => {
    // Just dismiss — workout stays active. The tab will show the resume
    // banner on next visit.
    router.back();
  };

  if (!workoutId) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingFull}>
          <Text style={styles.muted}>No workout id provided.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const loading = workoutQ.isLoading || setsQ.isLoading;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={onCancel} hitSlop={12}>
          <Text style={styles.cancel}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Workout</Text>
        <Pressable onPress={onEnd} hitSlop={12} disabled={endMutation.isPending}>
          <Text style={styles.endLink}>End</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}>
        <Text style={styles.fieldLabel}>WORKOUT NAME</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={onRenameBlur}
          placeholder="Workout"
          placeholderTextColor="#9ca3af"
          style={styles.nameInput}
          autoCapitalize="sentences"
          maxLength={80}
        />

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : cards.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No exercises yet</Text>
            <Text style={styles.emptyBody}>
              Tap <Text style={{ fontWeight: '700' }}>Add exercise</Text> to
              pick from the library or create your own.
            </Text>
          </View>
        ) : (
          cards.map((c) => (
            <ExerciseCard
              key={c.exercise.id}
              workoutId={workoutId}
              exercise={c.exercise}
              sets={c.sets}
              onRemoveCard={() => removePending(c.exercise.id)}
            />
          ))
        )}

        <Pressable
          onPress={onAddExercise}
          style={({ pressed }) => [styles.addExercise, pressed && styles.addExercisePressed]}>
          <Text style={styles.addExerciseText}>＋ Add exercise</Text>
        </Pressable>
      </ScrollView>

      <KeyboardDoneBar nativeID={DONE_ACCESSORY_ID} />
    </SafeAreaView>
  );
}

/**
 * One exercise's worth of state inside the session: the saved sets above,
 * the draft inputs below, the save button.
 *
 * Saving:
 *   - Build a payload from the active draft, parsing each field's text into
 *     the canonical numeric type the schema expects (m → s, km → m).
 *   - Reject the save if the user filled in nothing meaningful (matching
 *     the schema's at-least-one-value refine).
 *   - On success, clear the draft so the user can immediately start
 *     entering the next set.
 *
 * Long-press a saved row → delete confirmation. We don't expose tap-to-edit
 * yet (mutation is reserved in lib/workouts.ts but no UI surface).
 */
function ExerciseCard({
  workoutId,
  exercise,
  sets,
  onRemoveCard,
}: {
  workoutId: string;
  exercise: Exercise;
  sets: WorkoutSetWithExercise[];
  onRemoveCard: () => void;
}) {
  const [draft, setDraft] = useState<Draft>({});
  const addSet = useAddSet();
  const deleteSet = useDeleteSet();

  const fields = fieldsForCategory(exercise.category);
  const nextIndex = sets.length + 1;

  const setField = useCallback((k: FieldKey, v: string) => {
    setDraft((prev) => ({ ...prev, [k]: v }));
  }, []);

  const handleSave = async () => {
    const parsed = parseDraft(draft, fields);
    if (parsed === 'empty') {
      Alert.alert(
        'Enter at least one value',
        'Add reps, weight, time, or distance before saving the set.',
      );
      return;
    }
    if (parsed === 'invalid') {
      Alert.alert(
        'Check your numbers',
        'One of the fields has a value we couldn\u2019t read. Use digits only (e.g. 60 or 7.5).',
      );
      return;
    }
    if (nextIndex > 50) {
      Alert.alert('Too many sets', 'Up to 50 sets per exercise per workout.');
      return;
    }
    try {
      await addSet.mutateAsync({
        workout_id: workoutId,
        exercise_id: exercise.id,
        set_index: nextIndex,
        // No notes input on the session card yet; future "tap set to edit"
        // flow can backfill. Schema's transform yields `notes: string|null`
        // post-parse so we satisfy the type with an explicit null here.
        notes: null,
        ...parsed,
      });
      setDraft({});
    } catch (e) {
      const msg = formatZodError(e);
      Alert.alert(
        'Could not save set',
        msg === 'Validation failed.' ? (e as Error).message : msg,
      );
    }
  };

  const onLongPressSet = (s: WorkoutSetWithExercise) => {
    Alert.alert('Delete set?', `Set ${s.set_index} of ${exercise.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSet.mutateAsync({ id: s.id, workoutId });
          } catch (e) {
            Alert.alert('Could not delete', (e as Error).message);
          }
        },
      },
    ]);
  };

  const onRemoveEmpty = () => {
    if (sets.length > 0) return;
    Alert.alert('Remove this exercise?', exercise.name, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: onRemoveCard },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {exercise.name}
          </Text>
          <Text style={styles.cardCategory}>
            {EXERCISE_CATEGORY_LABEL[exercise.category]}
            {exercise.equipment ? ` · ${exercise.equipment}` : ''}
          </Text>
        </View>
        {sets.length === 0 ? (
          <Pressable onPress={onRemoveEmpty} hitSlop={8}>
            <Text style={styles.removeLink}>Remove</Text>
          </Pressable>
        ) : null}
      </View>

      {sets.length > 0 ? (
        <View style={styles.setsTable}>
          {sets.map((s) => (
            <Pressable
              key={s.id}
              onLongPress={() => onLongPressSet(s)}
              delayLongPress={400}
              style={({ pressed }) => [
                styles.setRow,
                pressed && styles.setRowPressed,
              ]}>
              <Text style={styles.setIndex}>{s.set_index}</Text>
              <Text style={styles.setSummary} numberOfLines={1}>
                {summariseSet(s, exercise.category)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.draftRow}>
        <Text style={styles.draftIndex}>{nextIndex}</Text>
        <View style={styles.draftFields}>
          {fields.map((f) => (
            <DraftInput
              key={f}
              field={f}
              value={draft[f] ?? ''}
              onChange={(v) => setField(f, v)}
            />
          ))}
        </View>
        <Pressable
          onPress={handleSave}
          disabled={addSet.isPending}
          style={({ pressed }) => [
            styles.saveBtn,
            pressed && styles.saveBtnPressed,
            addSet.isPending && styles.saveBtnDisabled,
          ]}>
          {addSet.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

/**
 * One labelled numeric input matching one schema field. Compact so multiple
 * fit on a single row inside the card.
 */
function DraftInput({
  field,
  value,
  onChange,
}: {
  field: FieldKey;
  value: string;
  onChange: (v: string) => void;
}) {
  const meta = FIELD_META[field];
  return (
    <View style={styles.draftField}>
      <Text style={styles.draftFieldLabel}>{meta.label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={meta.keyboardType}
        placeholder={meta.placeholder}
        placeholderTextColor="#9ca3af"
        style={styles.draftInput}
        inputAccessoryViewID={DONE_ACCESSORY_ID}
        maxLength={8}
      />
    </View>
  );
}

const FIELD_META: Record<
  FieldKey,
  { label: string; placeholder: string; keyboardType: 'number-pad' | 'decimal-pad' }
> = {
  reps: { label: 'REPS', placeholder: '0', keyboardType: 'number-pad' },
  weight_kg: { label: 'KG', placeholder: '0', keyboardType: 'decimal-pad' },
  duration_min: { label: 'MIN', placeholder: '0', keyboardType: 'decimal-pad' },
  distance_km: { label: 'KM', placeholder: '0', keyboardType: 'decimal-pad' },
  rpe: { label: 'RPE', placeholder: '0', keyboardType: 'decimal-pad' },
};

/**
 * Translate a draft (string text fields) into the canonical schema shape:
 *   - reps stays integer
 *   - weight_kg stays decimal kg
 *   - duration_min × 60 → duration_s integer
 *   - distance_km × 1000 → distance_m integer
 *   - rpe stays decimal 0–10
 *
 * Returns:
 *   - 'empty' if no fields filled
 *   - 'invalid' if any non-empty field fails to parse
 *   - the canonical payload otherwise
 */
function parseDraft(
  draft: Draft,
  fields: FieldKey[],
):
  | 'empty'
  | 'invalid'
  | {
      reps?: number;
      weight_kg?: number;
      duration_s?: number;
      distance_m?: number;
      rpe?: number;
    } {
  const out: Record<string, number> = {};
  let any = false;
  for (const f of fields) {
    const raw = (draft[f] ?? '').trim();
    if (raw === '') continue;
    const n = Number(raw.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return 'invalid';
    any = true;
    switch (f) {
      case 'reps':
        if (!Number.isInteger(n)) return 'invalid';
        out.reps = n;
        break;
      case 'weight_kg':
        out.weight_kg = n;
        break;
      case 'duration_min':
        out.duration_s = Math.round(n * 60);
        break;
      case 'distance_km':
        out.distance_m = Math.round(n * 1000);
        break;
      case 'rpe':
        if (n > 10) return 'invalid';
        out.rpe = n;
        break;
    }
  }
  if (!any) return 'empty';
  return out;
}

/** One-line saved-set summary, category-tuned. */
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
  return parts.length ? parts.join(' \u00b7 ') : 'logged';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  loadingFull: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loading: { paddingVertical: 24, alignItems: 'center' },
  muted: { color: '#6b7280' },

  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancel: { fontSize: 15, color: '#6b7280', minWidth: 60 },
  title: { fontSize: 17, fontWeight: '700' },
  endLink: { fontSize: 15, fontWeight: '700', color: '#b91c1c', minWidth: 60, textAlign: 'right' },

  container: { padding: 16, paddingBottom: 48, gap: 14 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  nameInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 6,
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  cardCategory: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  removeLink: { fontSize: 13, color: '#b91c1c', fontWeight: '600' },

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
  setRowPressed: { backgroundColor: '#f3f4f6' },
  setIndex: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9ca3af',
    width: 18,
    textAlign: 'center',
  },
  setSummary: { fontSize: 14, color: '#111827', flex: 1 },

  draftRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  draftIndex: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
    width: 18,
    textAlign: 'center',
    paddingBottom: 12,
  },
  draftFields: { flex: 1, flexDirection: 'row', gap: 6 },
  draftField: { flex: 1 },
  draftFieldLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#9ca3af',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  draftInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    textAlign: 'center',
  },
  saveBtn: {
    backgroundColor: '#111827',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnPressed: { opacity: 0.85 },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  addExercise: {
    backgroundColor: '#f3f4f6',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderStyle: 'dashed',
  },
  addExercisePressed: { opacity: 0.85 },
  addExerciseText: { fontSize: 15, fontWeight: '700', color: '#111827' },

  empty: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 6 },
  emptyBody: {
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
});
