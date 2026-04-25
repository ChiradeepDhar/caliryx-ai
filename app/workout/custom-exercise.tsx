/**
 * Calify AI — create a custom exercise.
 *
 * Reached from the picker's "Create custom" footer. On save we:
 *   1. Insert the row via useCreateCustomExercise (Zod-validated, RLS-
 *      stamped with created_by = auth.uid()).
 *   2. Push the new row into the workout-session store as a pending pick
 *      so the user can immediately start logging sets without re-finding
 *      what they just made.
 *   3. Pop twice — past the picker, back to the session — so the new card
 *      appears alongside the rest of the workout's exercises.
 *
 * Fields mirror the seed columns: name, category, muscle_groups (multi-
 * select up to 6), equipment, instructions. Category and name are required;
 * everything else is optional.
 */
import { router } from 'expo-router';
import { useState } from 'react';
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

import {
  EXERCISE_CATEGORY_LABEL,
  EXERCISE_CATEGORY_ORDER,
  type ExerciseCategory,
  useCreateCustomExercise,
} from '@/lib/exercises';
import { useWorkoutSessionStore } from '@/lib/stores/workout-session';
import { formatZodError } from '@/lib/validation/schemas';

// Vocabulary lifted from the seed migration's design notes — kept in sync
// with `muscleGroupSchema` in lib/validation/schemas.ts. Order is roughly
// "common upper → lower → whole-body" so users scan it intuitively.
const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'biceps',
  'triceps',
  'core',
  'legs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'full_body',
  'cardio',
] as const;
type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

const MAX_GROUPS = 6;

export default function CustomExerciseScreen() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('strength');
  const [groups, setGroups] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState('');
  const [instructions, setInstructions] = useState('');

  const createMutation = useCreateCustomExercise();
  const addPending = useWorkoutSessionStore((s) => s.addPending);

  const trimmedName = name.trim();
  const canSave = trimmedName.length >= 2 && !createMutation.isPending;

  const toggleGroup = (g: MuscleGroup) => {
    setGroups((prev) => {
      if (prev.includes(g)) return prev.filter((x) => x !== g);
      if (prev.length >= MAX_GROUPS) return prev;
      return [...prev, g];
    });
  };

  const onSave = async () => {
    if (!canSave) return;
    try {
      const created = await createMutation.mutateAsync({
        name: trimmedName,
        category,
        muscle_groups: groups,
        equipment: equipment.trim() || null,
        instructions: instructions.trim() || null,
      });
      // Add to the live session as a pending pick — saves the user a
      // round-trip through the picker.
      addPending(created);
      // Pop twice: dismiss this form AND the picker that pushed it.
      router.back();
      router.back();
    } catch (e) {
      const msg = formatZodError(e);
      Alert.alert(
        'Could not save exercise',
        msg === 'Validation failed.' ? (e as Error).message : msg,
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Custom exercise</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}>
        <Field label="Name" required>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Pendlay Row"
            placeholderTextColor="#9ca3af"
            style={styles.input}
            autoCapitalize="words"
            maxLength={80}
          />
        </Field>

        <Field label="Category" required>
          <View style={styles.pillRow}>
            {EXERCISE_CATEGORY_ORDER.map((c) => {
              const active = c === category;
              return (
                <Pressable
                  key={c}
                  onPress={() => setCategory(c)}
                  style={[styles.pill, active && styles.pillActive]}>
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {EXERCISE_CATEGORY_LABEL[c]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Field>

        <Field
          label={`Muscle groups (up to ${MAX_GROUPS})`}
          hint={
            groups.length > 0
              ? `${groups.length}/${MAX_GROUPS} selected`
              : 'Optional — helps with future filtering.'
          }>
          <View style={styles.pillRow}>
            {MUSCLE_GROUPS.map((g) => {
              const active = groups.includes(g);
              const disabled = !active && groups.length >= MAX_GROUPS;
              return (
                <Pressable
                  key={g}
                  onPress={() => toggleGroup(g)}
                  disabled={disabled}
                  style={[
                    styles.pill,
                    active && styles.pillActive,
                    disabled && styles.pillDisabled,
                  ]}>
                  <Text
                    style={[styles.pillText, active && styles.pillTextActive]}>
                    {g.replace('_', ' ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Field>

        <Field label="Equipment (optional)">
          <TextInput
            value={equipment}
            onChangeText={setEquipment}
            placeholder="e.g. barbell, dumbbell, machine"
            placeholderTextColor="#9ca3af"
            style={styles.input}
            maxLength={40}
          />
        </Field>

        <Field label="Instructions (optional)">
          <TextInput
            value={instructions}
            onChangeText={setInstructions}
            placeholder="Cue notes, form reminders…"
            placeholderTextColor="#9ca3af"
            style={[styles.input, styles.multiline]}
            multiline
            maxLength={1000}
          />
        </Field>

        <Text style={styles.note}>
          Saved privately to your account. Only you see or pick this exercise.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onSave}
          disabled={!canSave}
          style={[styles.primary, !canSave && styles.primaryDisabled]}>
          {createMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Save & add to workout</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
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
  container: { padding: 20, paddingBottom: 32, gap: 4 },
  field: { marginBottom: 12 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  required: { color: '#b91c1c' },
  hint: { fontSize: 12, color: '#9ca3af', marginTop: 6 },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  pillActive: { backgroundColor: '#111827' },
  pillDisabled: { opacity: 0.4 },
  pillText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  pillTextActive: { color: '#fff' },
  note: { fontSize: 12, color: '#9ca3af', marginTop: 10 },
  footer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    backgroundColor: '#fff',
  },
  primary: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryDisabled: { opacity: 0.4 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
