/**
 * Calify AI — workout template editor (Phase 2b.6 Feature B).
 *
 * One screen, two modes:
 *   - Create: route is `/template/edit` (no `?id=`). Empty form.
 *   - Edit:   route is `/template/edit?id=<uuid>`. Prefills via `useTemplate(id)`.
 *
 * UX:
 *   - Name (required) + Notes (optional)
 *   - Card list: one card per exercise with target_sets / target_reps /
 *     target_weight_kg numeric inputs. Tap remove to drop the card. Order is
 *     pick order — first picked appears first in the session when started.
 *   - "+ Add exercise" pushes /workout/exercise-picker?target=template.
 *     Picks land in `useTemplateDraftStore.pending`; on focus we drain that
 *     store into the local card list with empty targets.
 *   - Save (header right) validates the form and writes:
 *       Create mode: createTemplate → addTemplateExercise per card
 *       Edit mode:   updateTemplate → delete-all-children → addTemplateExercise per card
 *     The delete-then-reinsert simplifies edit-mode save (no diffing) and is
 *     safe because templates are user-private and small.
 *   - Delete (footer, edit-mode only) hard-deletes the template via
 *     useDeleteTemplate (cascades children).
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import type { Exercise } from '@/lib/exercises';
import { useTemplateDraftStore } from '@/lib/stores/template-draft';
import { supabase } from '@/lib/supabase';
import {
  useAddTemplateExercise,
  useCreateTemplate,
  useDeleteTemplate,
  useTemplate,
  useUpdateTemplate,
} from '@/lib/templates';
import { formatZodError } from '@/lib/validation/schemas';

const DONE_ID = 'template-edit-done';

type Card = {
  /** Server id when this card was loaded from a saved template; undefined
   *  for newly-picked exercises. Used at save time to know what to delete. */
  serverChildId?: string;
  exercise: Exercise;
  /** Stringified inputs so empty / partial typing is preserved verbatim
   *  (typing "1." for "1.5" mid-flight shouldn't reset to NaN). Coerced
   *  to number on save. */
  target_sets: string;
  target_reps: string;
  target_weight_kg: string;
};

const numOrNull = (s: string): number | null => {
  const t = s.trim();
  if (t.length === 0) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export default function TemplateEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = typeof params.id === 'string' && params.id.length > 0 ? params.id : null;
  const isEdit = editId !== null;

  const existing = useTemplate(editId);

  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [cards, setCards] = useState<Card[]>([]);
  const [saving, setSaving] = useState(false);

  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const deleteTemplate = useDeleteTemplate();
  const addExercise = useAddTemplateExercise();

  // Prefill once when the existing template loads. Subsequent edits to the
  // form must not be clobbered by a stale refetch — so we gate on a one-shot
  // "hydrated" flag tied to the existing.data identity.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (!isEdit) {
      setHydrated(true);
      return;
    }
    if (hydrated || !existing.data) return;
    setName(existing.data.template.name);
    setNotes(existing.data.template.notes ?? '');
    setCards(
      existing.data.exercises.map((row) => ({
        serverChildId: row.id,
        exercise: row.exercise,
        target_sets: row.target_sets != null ? String(row.target_sets) : '',
        target_reps: row.target_reps != null ? String(row.target_reps) : '',
        target_weight_kg:
          row.target_weight_kg != null ? String(row.target_weight_kg) : '',
      })),
    );
    setHydrated(true);
  }, [isEdit, existing.data, hydrated]);

  // Drain the template-draft store on focus — this is how exercise-picker
  // returns picks to us. We append each picked exercise as a fresh card
  // (deduping against ones already present) and clear the store so a
  // subsequent picker round starts clean.
  useFocusEffect(
    useCallback(() => {
      const pending = useTemplateDraftStore.getState().pending;
      if (pending.length === 0) return;
      setCards((prev) => {
        const seen = new Set(prev.map((c) => c.exercise.id));
        const additions: Card[] = [];
        for (const ex of pending) {
          if (seen.has(ex.id)) continue;
          seen.add(ex.id);
          additions.push({
            exercise: ex,
            target_sets: '',
            target_reps: '',
            target_weight_kg: '',
          });
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
      useTemplateDraftStore.getState().reset();
    }, []),
  );

  const onAddExercise = () => {
    Keyboard.dismiss();
    router.push('/workout/exercise-picker?target=template');
  };

  const onPatchCard = (idx: number, patch: Partial<Card>) => {
    setCards((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const onRemoveCard = (idx: number) => {
    setCards((prev) => prev.filter((_, i) => i !== idx));
  };

  const onSave = async () => {
    Keyboard.dismiss();
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      Alert.alert('Add a name', 'Templates need a short name to show on the rail.');
      return;
    }
    if (cards.length === 0) {
      Alert.alert(
        'Add an exercise',
        'A template needs at least one exercise. Tap "+ Add exercise" to pick one.',
      );
      return;
    }

    setSaving(true);
    try {
      let templateId = editId;

      if (isEdit && editId) {
        await updateTemplate.mutateAsync({
          id: editId,
          input: { name: trimmedName, notes: notes.trim() || null },
        });
        // Delete-then-reinsert — simplest correct edit-mode save. Templates
        // are tiny (≤ ~10 children) and the operations are scoped to one
        // user under RLS, so consistency risk is minimal. The unique
        // (template_id, position) constraint forces this order: clear
        // first, then re-insert with fresh positions.
        const { error: delErr } = await supabase
          .from('workout_template_exercises')
          .delete()
          .eq('template_id', editId);
        if (delErr) throw delErr;
      } else {
        const created = await createTemplate.mutateAsync({
          name: trimmedName,
          notes: notes.trim() || null,
        });
        templateId = created.id;
      }

      if (!templateId) throw new Error('No template id after save.');

      // Reinsert children in current order. Each call validates targets
      // independently via the zod schema inside `useAddTemplateExercise`.
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        await addExercise.mutateAsync({
          template_id: templateId,
          exercise_id: c.exercise.id,
          position: i,
          target_sets: numOrNull(c.target_sets),
          target_reps: numOrNull(c.target_reps),
          target_weight_kg: numOrNull(c.target_weight_kg),
        });
      }

      router.back();
    } catch (err) {
      Alert.alert('Could not save template', formatZodError(err) || (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!isEdit || !editId) return;
    Alert.alert(
      'Delete template?',
      'This removes the template only. Workouts you started from it stay in your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTemplate.mutateAsync(editId);
              router.back();
            } catch (err) {
              Alert.alert('Could not delete', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  const headerTitle = isEdit ? 'Edit template' : 'New template';
  const ready = !isEdit || hydrated;

  // While loading an existing template, show a centered spinner to avoid a
  // mid-edit prefill jolt.
  const showSpinner = useMemo(() => isEdit && !ready, [isEdit, ready]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {headerTitle}
        </Text>
        <Pressable
          onPress={onSave}
          disabled={saving}
          hitSlop={12}
          style={({ pressed }) => [
            styles.saveBtn,
            (pressed || saving) && styles.saveBtnPressed,
          ]}>
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </Pressable>
      </View>

      {showSpinner ? (
        <View style={styles.spinnerWrap}>
          <ActivityIndicator />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScrollBeginDrag={Keyboard.dismiss}>
            <Text style={styles.sectionLabel}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Push Day A"
              placeholderTextColor="#9ca3af"
              maxLength={60}
              style={styles.input}
              returnKeyType="done"
            />

            <Text style={styles.sectionLabel}>Notes (optional)</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Reminders, tempo, rest…"
              placeholderTextColor="#9ca3af"
              maxLength={200}
              multiline
              style={[styles.input, styles.notesInput]}
            />

            <View style={styles.exercisesHeader}>
              <Text style={styles.sectionLabel}>Exercises</Text>
              <Text style={styles.exerciseCount}>
                {cards.length === 0
                  ? 'None yet'
                  : `${cards.length} ${cards.length === 1 ? 'exercise' : 'exercises'}`}
              </Text>
            </View>

            {cards.map((card, idx) => (
              <View key={`${card.exercise.id}-${idx}`} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {card.exercise.name}
                  </Text>
                  <Pressable onPress={() => onRemoveCard(idx)} hitSlop={10}>
                    <Text style={styles.cardRemove}>Remove</Text>
                  </Pressable>
                </View>
                <View style={styles.targetRow}>
                  <TargetInput
                    label="Sets"
                    value={card.target_sets}
                    onChange={(v) => onPatchCard(idx, { target_sets: v })}
                  />
                  <TargetInput
                    label="Reps"
                    value={card.target_reps}
                    onChange={(v) => onPatchCard(idx, { target_reps: v })}
                  />
                  <TargetInput
                    label="Weight (kg)"
                    value={card.target_weight_kg}
                    onChange={(v) => onPatchCard(idx, { target_weight_kg: v })}
                    decimal
                  />
                </View>
              </View>
            ))}

            <Pressable onPress={onAddExercise} style={styles.addBtn}>
              <Text style={styles.addBtnPlus}>＋</Text>
              <Text style={styles.addBtnText}>Add exercise</Text>
            </Pressable>

            {isEdit && (
              <Pressable onPress={onDelete} style={styles.deleteBtn}>
                <Text style={styles.deleteBtnText}>Delete template</Text>
              </Pressable>
            )}

            <View style={{ height: 24 }} />
          </ScrollView>
          <KeyboardDoneBar nativeID={DONE_ID} />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function TargetInput({
  label,
  value,
  onChange,
  decimal = false,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  decimal?: boolean;
}) {
  return (
    <View style={styles.targetCol}>
      <Text style={styles.targetLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="—"
        placeholderTextColor="#cbd5e1"
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        inputAccessoryViewID={DONE_ID}
        style={styles.targetInput}
      />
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
  title: { fontSize: 17, fontWeight: '700', flex: 1, textAlign: 'center' },
  saveBtn: {
    width: 60,
    paddingVertical: 6,
    backgroundColor: '#111827',
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnPressed: { opacity: 0.7 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  spinnerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 6,
  },
  exercisesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  exerciseCount: { fontSize: 12, color: '#9ca3af', marginTop: 16 },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  notesInput: { minHeight: 64, textAlignVertical: 'top' },

  card: {
    backgroundColor: '#fafafa',
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardName: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1, marginRight: 8 },
  cardRemove: { fontSize: 13, color: '#dc2626', fontWeight: '600' },
  targetRow: { flexDirection: 'row', gap: 10 },
  targetCol: { flex: 1 },
  targetLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  targetInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
    textAlign: 'center',
  },

  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    marginTop: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  addBtnPlus: { fontSize: 18, color: '#475569', fontWeight: '700' },
  addBtnText: { fontSize: 15, color: '#475569', fontWeight: '600' },

  deleteBtn: {
    marginTop: 24,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteBtnText: { fontSize: 14, color: '#dc2626', fontWeight: '600' },
});
