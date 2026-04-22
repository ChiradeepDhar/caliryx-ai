import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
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

import { PillSelect } from '@/components/pill-select';
import { useOnboardingDraft } from '@/lib/stores/onboarding';

const MIN_DOB = new Date(1930, 0, 1);
const MAX_DOB = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 13); // COPPA: 13+
  return d;
})();

type HeightUnit = 'cm' | 'ft_in';

const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;

/** Round a number to the nearest integer, guarding against NaN. */
const round = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0);

/** Convert cm -> { ft, in } rounded to whole inches. */
function cmToFtIn(cm: number): { ft: number; inches: number } {
  if (!cm || cm <= 0) return { ft: 0, inches: 0 };
  const totalInches = cm / CM_PER_INCH;
  let ft = Math.floor(totalInches / INCHES_PER_FOOT);
  let inches = Math.round(totalInches - ft * INCHES_PER_FOOT);
  // Handle the round-up edge case: 71.6 in -> 5 ft 12 in -> 6 ft 0 in.
  if (inches === INCHES_PER_FOOT) {
    ft += 1;
    inches = 0;
  }
  return { ft, inches };
}

/** Convert { ft, in } -> cm, rounded to the nearest whole cm. */
function ftInToCm(ft: number, inches: number): number {
  return round((ft || 0) * INCHES_PER_FOOT * CM_PER_INCH + (inches || 0) * CM_PER_INCH);
}

export default function OnboardingBasics() {
  const router = useRouter();
  const draft = useOnboardingDraft();

  // Height state — we store the canonical cm in the Zustand draft, but the
  // UI can be toggled between cm and ft/in. Switching units preserves the
  // value by auto-converting so the user never loses what they typed.
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [cmText, setCmText] = useState(
    draft.heightCm != null ? String(draft.heightCm) : '',
  );
  const initialFtIn = cmToFtIn(draft.heightCm ?? 0);
  const [ftText, setFtText] = useState(
    draft.heightCm != null ? String(initialFtIn.ft) : '',
  );
  const [inText, setInText] = useState(
    draft.heightCm != null ? String(initialFtIn.inches) : '',
  );

  const handleUnitChange = (next: HeightUnit) => {
    if (next === heightUnit) return;
    if (next === 'ft_in') {
      // Coming from cm — pre-fill ft/in from the current cm value.
      const cm = Number(cmText);
      if (cm > 0) {
        const { ft, inches } = cmToFtIn(cm);
        setFtText(String(ft));
        setInText(String(inches));
      }
    } else {
      // Coming from ft/in — pre-fill cm from the current ft/in values.
      const cm = ftInToCm(Number(ftText), Number(inText));
      if (cm > 0) setCmText(String(cm));
    }
    setHeightUnit(next);
  };

  // The canonical height in cm — always derived from whichever unit the
  // user is currently editing in, so validation & draft writes have one
  // source of truth.
  const heightCm = useMemo(() => {
    if (heightUnit === 'cm') return Number(cmText) || 0;
    return ftInToCm(Number(ftText), Number(inText));
  }, [heightUnit, cmText, ftText, inText]);

  // Conversion hint shown below the input in the *other* unit, so the user
  // gets immediate feedback that they entered something sensible.
  const heightHint = useMemo(() => {
    if (heightCm < 50) return '';
    if (heightUnit === 'cm') {
      const { ft, inches } = cmToFtIn(heightCm);
      return `\u2248 ${ft} ft ${inches} in`;
    }
    return `\u2248 ${heightCm} cm`;
  }, [heightUnit, heightCm]);

  const [showPicker, setShowPicker] = useState(false);
  const [dob, setDob] = useState<Date | null>(
    draft.dobISO ? new Date(draft.dobISO) : null,
  );

  const onDobChange = (e: DateTimePickerEvent, selected?: Date) => {
    // Android dismisses the native dialog after a single pick; iOS stays open
    // until the user taps "Done".
    if (Platform.OS === 'android') setShowPicker(false);
    if (e.type === 'dismissed') return;
    if (selected) setDob(selected);
  };

  const canContinue = !!draft.sex && !!dob && heightCm >= 100 && heightCm <= 250;

  const handleNext = () => {
    if (!draft.sex || !dob || !heightCm) {
      Alert.alert('Incomplete', 'Please fill in all fields.');
      return;
    }
    if (heightCm < 100 || heightCm > 250) {
      Alert.alert(
        'Unusual height',
        'Please enter a height between 100 cm (3 ft 3 in) and 250 cm (8 ft 2 in).',
      );
      return;
    }
    draft.set({
      dobISO: dob.toISOString().slice(0, 10),
      heightCm,
    });
    router.push('/(onboarding)/activity');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.stepHint}>Step 1 of 3</Text>
          <Text style={styles.title}>The basics</Text>

          <Text style={styles.label}>Sex assigned at birth</Text>
          <PillSelect
            layout="row"
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' },
            ]}
            value={draft.sex}
            onChange={(v) => draft.set({ sex: v })}
          />

          <Text style={styles.label}>Date of birth</Text>
          <Pressable style={styles.dateBtn} onPress={() => setShowPicker((v) => !v)}>
            <Text style={[styles.dateBtnText, !dob && styles.dateBtnPlaceholder]}>
              {dob ? dob.toLocaleDateString() : 'Pick a date'}
            </Text>
          </Pressable>
          {showPicker && (
            <View style={Platform.OS === 'ios' ? styles.iosPickerWrap : undefined}>
              <DateTimePicker
                value={dob ?? new Date(1995, 0, 1)}
                mode="date"
                // `inline` = modern iOS 14+ calendar (visible text, no theme issues).
                // Android: `default` shows the native dialog.
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                // Force light rendering so wheel/calendar text stays visible on our
                // white onboarding screens regardless of OS dark-mode setting.
                themeVariant="light"
                textColor="#111827"
                accentColor="#111827"
                minimumDate={MIN_DOB}
                maximumDate={MAX_DOB}
                onChange={onDobChange}
              />
              {Platform.OS === 'ios' && (
                <Pressable style={styles.iosPickerDone} onPress={() => setShowPicker(false)}>
                  <Text style={styles.iosPickerDoneText}>Done</Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={styles.heightLabelRow}>
            <Text style={styles.label}>Height</Text>
            <View style={styles.unitToggle}>
              <Pressable
                style={[
                  styles.unitOption,
                  heightUnit === 'cm' && styles.unitOptionActive,
                ]}
                onPress={() => handleUnitChange('cm')}
              >
                <Text
                  style={[
                    styles.unitOptionText,
                    heightUnit === 'cm' && styles.unitOptionTextActive,
                  ]}
                >
                  cm
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.unitOption,
                  heightUnit === 'ft_in' && styles.unitOptionActive,
                ]}
                onPress={() => handleUnitChange('ft_in')}
              >
                <Text
                  style={[
                    styles.unitOptionText,
                    heightUnit === 'ft_in' && styles.unitOptionTextActive,
                  ]}
                >
                  ft / in
                </Text>
              </Pressable>
            </View>
          </View>

          {heightUnit === 'cm' ? (
            <TextInput
              style={styles.input}
              placeholder="e.g. 175"
              keyboardType="number-pad"
              value={cmText}
              onChangeText={setCmText}
              maxLength={3}
            />
          ) : (
            <View style={styles.ftInRow}>
              <View style={styles.ftInField}>
                <TextInput
                  style={styles.input}
                  placeholder="5"
                  keyboardType="number-pad"
                  value={ftText}
                  onChangeText={setFtText}
                  maxLength={1}
                />
                <Text style={styles.ftInSuffix}>ft</Text>
              </View>
              <View style={styles.ftInField}>
                <TextInput
                  style={styles.input}
                  placeholder="9"
                  keyboardType="number-pad"
                  value={inText}
                  onChangeText={setInText}
                  maxLength={2}
                />
                <Text style={styles.ftInSuffix}>in</Text>
              </View>
            </View>
          )}
          {!!heightHint && <Text style={styles.heightHint}>{heightHint}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={[styles.cta, !canContinue && styles.ctaDisabled]}
            onPress={handleNext}
            disabled={!canContinue}
          >
            <Text style={styles.ctaText}>Continue</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  container: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40, gap: 10 },
  stepHint: { fontSize: 13, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginTop: 16, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#f9fafb',
  },
  dateBtn: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#f9fafb',
  },
  dateBtnText: { fontSize: 16, color: '#111827' },
  dateBtnPlaceholder: { color: '#9ca3af' },
  iosPickerWrap: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  iosPickerDone: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  iosPickerDoneText: { fontSize: 15, fontWeight: '600', color: '#111827' },

  // Height: label row + unit toggle + ft/in fields
  heightLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 6,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    padding: 3,
  },
  unitOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  unitOptionActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  unitOptionText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  unitOptionTextActive: { color: '#111827' },
  ftInRow: { flexDirection: 'row', gap: 10 },
  ftInField: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  ftInSuffix: {
    position: 'absolute',
    right: 14,
    fontSize: 14,
    fontWeight: '600',
    color: '#9ca3af',
  },
  heightHint: { fontSize: 13, color: '#6b7280', marginTop: 6 },

  footer: { paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  cta: { backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
