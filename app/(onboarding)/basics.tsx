import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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

export default function OnboardingBasics() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const [heightText, setHeightText] = useState(
    draft.heightCm != null ? String(draft.heightCm) : '',
  );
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

  const canContinue = !!draft.sex && !!dob && !!heightText && Number(heightText) > 50;

  const handleNext = () => {
    const heightCm = Number(heightText);
    if (!draft.sex || !dob || !heightCm) {
      Alert.alert('Incomplete', 'Please fill in all fields.');
      return;
    }
    if (heightCm < 100 || heightCm > 250) {
      Alert.alert('Unusual height', 'Please enter a height between 100 and 250 cm.');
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

          <Text style={styles.label}>Height (cm)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 175"
            keyboardType="number-pad"
            value={heightText}
            onChangeText={setHeightText}
            maxLength={3}
          />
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
  footer: { paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  cta: { backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
