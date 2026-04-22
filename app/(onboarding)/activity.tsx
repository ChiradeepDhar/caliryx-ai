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
import { ACTIVITY_LABEL, type ActivityLevel } from '@/lib/fitness/tdee';
import { useOnboardingDraft } from '@/lib/stores/onboarding';

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; description: string }[] = [
  { value: 'sedentary', label: 'Sedentary', description: ACTIVITY_LABEL.sedentary },
  { value: 'light', label: 'Lightly active', description: ACTIVITY_LABEL.light },
  { value: 'moderate', label: 'Moderately active', description: ACTIVITY_LABEL.moderate },
  { value: 'active', label: 'Very active', description: ACTIVITY_LABEL.active },
  { value: 'very_active', label: 'Extra active', description: ACTIVITY_LABEL.very_active },
];

export default function OnboardingActivity() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const [weightText, setWeightText] = useState(
    draft.weightKg != null ? String(draft.weightKg) : '',
  );

  const canContinue = !!draft.activity && !!weightText && Number(weightText) > 20;

  const handleNext = () => {
    const weightKg = Number(weightText);
    if (!draft.activity || !weightKg) {
      Alert.alert('Incomplete', 'Please fill in all fields.');
      return;
    }
    if (weightKg < 30 || weightKg > 300) {
      Alert.alert('Unusual weight', 'Please enter a weight between 30 and 300 kg.');
      return;
    }
    draft.set({ weightKg });
    router.push('/(onboarding)/goal');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.stepHint}>Step 2 of 3</Text>
          <Text style={styles.title}>Where are you now?</Text>

          <Text style={styles.label}>Current weight (kg)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 72"
            keyboardType="decimal-pad"
            value={weightText}
            onChangeText={setWeightText}
            maxLength={5}
          />

          <Text style={styles.label}>Activity level</Text>
          <PillSelect
            options={ACTIVITY_OPTIONS}
            value={draft.activity}
            onChange={(v) => draft.set({ activity: v })}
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
  footer: { paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  cta: { backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
