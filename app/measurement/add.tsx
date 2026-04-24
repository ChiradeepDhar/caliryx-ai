/**
 * Calify AI — add measurement (modal).
 *
 * Entry point from the Progress tab's "+ Add" button. Captures at minimum a
 * weight, optionally body-fat %, and the four tape measurements. Notes
 * field for context (e.g. "post-workout", "morning fasted"). `measured_at`
 * defaults to server now(); we don't expose a date picker in v1 — the
 * common case is "record today" and backdating is a rare enough need to
 * defer until users ask.
 *
 * All fields validated via `measurementSchema` — the same schema the data
 * layer enforces, but parsed here first so errors surface inline without
 * waiting for the mutation round-trip.
 *
 * iOS: numeric inputs attach to a shared KeyboardDoneBar for keyboard
 * dismissal. On Android the return-key is always available.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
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
import { useAddMeasurement } from '@/lib/measurements';
import {
  formatZodError,
  measurementSchema,
} from '@/lib/validation/schemas';

const DONE_ID = 'measurement-done';

export default function AddMeasurementScreen() {
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [hips, setHips] = useState('');
  const [arm, setArm] = useState('');
  const [thigh, setThigh] = useState('');
  const [notes, setNotes] = useState('');

  const addMeasurement = useAddMeasurement();

  // Parse on every keystroke so the Save button reflects validity live.
  // We pass undefined (not null/0) for empty fields so optional-schema
  // branches don't trigger "is null" refinements meant for explicit nulls.
  const parsed = useMemo(() => {
    const num = (s: string): number | undefined => {
      const t = s.trim();
      if (t === '') return undefined;
      const n = Number(t.replace(',', '.'));
      return Number.isFinite(n) ? n : undefined;
    };
    const payload: Record<string, unknown> = {};
    const w = num(weight);
    if (w !== undefined) payload.weight_kg = w;
    const bf = num(bodyFat);
    if (bf !== undefined) payload.body_fat_pct = bf;
    const wa = num(waist);
    if (wa !== undefined) payload.waist_cm = wa;
    const ch = num(chest);
    if (ch !== undefined) payload.chest_cm = ch;
    const hi = num(hips);
    if (hi !== undefined) payload.hips_cm = hi;
    const ar = num(arm);
    if (ar !== undefined) payload.arm_cm = ar;
    const th = num(thigh);
    if (th !== undefined) payload.thigh_cm = th;
    if (notes.trim().length > 0) payload.notes = notes.trim();
    const result = measurementSchema.safeParse(payload);
    return result.success ? result.data : null;
  }, [weight, bodyFat, waist, chest, hips, arm, thigh, notes]);

  const busy = addMeasurement.isPending;
  const canSave = !!parsed && !busy;

  const onSave = async () => {
    if (!parsed) return;
    try {
      await addMeasurement.mutateAsync(parsed);
      router.dismissAll();
    } catch (e) {
      // Zod errors are pre-empted by `parsed` being null before we reach
      // here, so anything thrown at this point is a network / DB error.
      // formatZodError falls through to a generic string on non-Zod errors.
      const msg = formatZodError(e);
      Alert.alert(
        'Could not save',
        msg === 'Validation failed.' ? (e as Error).message : msg,
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Add measurement</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}>
        <Text style={styles.sectionLabel}>Primary</Text>
        <Field label="Weight (kg)" required>
          <TextInput
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="e.g. 72.5"
            placeholderTextColor="#9ca3af"
            inputAccessoryViewID={DONE_ID}
            autoFocus
          />
        </Field>
        <Field label="Body fat %">
          <TextInput
            value={bodyFat}
            onChangeText={setBodyFat}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="optional"
            placeholderTextColor="#9ca3af"
            inputAccessoryViewID={DONE_ID}
          />
        </Field>

        <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Tape (optional)</Text>
        <View style={styles.grid}>
          <Field label="Waist (cm)" grid>
            <TextInput
              value={waist}
              onChangeText={setWaist}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="—"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ID}
            />
          </Field>
          <Field label="Chest (cm)" grid>
            <TextInput
              value={chest}
              onChangeText={setChest}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="—"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ID}
            />
          </Field>
        </View>
        <View style={styles.grid}>
          <Field label="Hips (cm)" grid>
            <TextInput
              value={hips}
              onChangeText={setHips}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="—"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ID}
            />
          </Field>
          <Field label="Arm (cm)" grid>
            <TextInput
              value={arm}
              onChangeText={setArm}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="—"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ID}
            />
          </Field>
        </View>
        <Field label="Thigh (cm)">
          <TextInput
            value={thigh}
            onChangeText={setThigh}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="—"
            placeholderTextColor="#9ca3af"
            inputAccessoryViewID={DONE_ID}
          />
        </Field>

        <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Notes</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. morning, post-workout, fasted"
          placeholderTextColor="#9ca3af"
          style={[styles.input, styles.notesInput]}
          multiline
        />

        <Text style={styles.hint}>
          Measured time is recorded automatically. All values are private to you.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onSave}
          disabled={!canSave}
          style={[styles.primary, !canSave && styles.primaryDisabled]}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Save measurement</Text>
          )}
        </Pressable>
      </View>

      <KeyboardDoneBar nativeID={DONE_ID} />
    </SafeAreaView>
  );
}

function Field({
  label,
  required,
  grid,
  children,
}: {
  label: string;
  required?: boolean;
  grid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.field, grid && styles.fieldGrid]}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  header: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancel: { fontSize: 15, color: '#6b7280', width: 60 },
  title: { fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 48, gap: 4 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  field: { marginBottom: 10 },
  fieldGrid: { flex: 1 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  required: { color: '#b91c1c' },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  notesInput: { minHeight: 72, textAlignVertical: 'top' },
  grid: { flexDirection: 'row', gap: 10 },
  hint: { fontSize: 12, color: '#9ca3af', marginTop: 14, lineHeight: 18 },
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
