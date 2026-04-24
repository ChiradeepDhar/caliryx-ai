import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PillSelect } from '@/components/pill-select';
import { useAuth } from '@/lib/auth';
import {
  ageYearsFromDob,
  dailyCalorieTarget,
  GOAL_LABEL,
  macroGrams,
  type Goal,
} from '@/lib/fitness/tdee';
import { useUpdateProfile } from '@/lib/profile';
import { useOnboardingDraft } from '@/lib/stores/onboarding';
import { supabase } from '@/lib/supabase';
import { formatZodError, measurementSchema } from '@/lib/validation/schemas';

const GOAL_OPTIONS: { value: Goal; label: string; description: string }[] = [
  { value: 'lose', label: GOAL_LABEL.lose, description: '~500 kcal deficit / day' },
  { value: 'maintain', label: GOAL_LABEL.maintain, description: 'Calories ≈ TDEE' },
  { value: 'gain', label: GOAL_LABEL.gain, description: '+300 kcal lean surplus' },
];

export default function OnboardingGoal() {
  const router = useRouter();
  const { user } = useAuth();
  const draft = useOnboardingDraft();
  const updateProfile = useUpdateProfile();
  const [saving, setSaving] = useState(false);

  const ready =
    !!draft.sex && !!draft.dobISO && !!draft.heightCm && !!draft.weightKg && !!draft.activity;

  const preview = useMemo(() => {
    if (!ready || !draft.goal) return null;
    const calories = Math.round(
      dailyCalorieTarget({
        sex: draft.sex!,
        weightKg: draft.weightKg!,
        heightCm: draft.heightCm!,
        ageYears: ageYearsFromDob(draft.dobISO!),
        activity: draft.activity!,
        goal: draft.goal,
      }),
    );
    const macros = macroGrams({
      calories,
      weightKg: draft.weightKg!,
      goal: draft.goal,
    });
    return { calories, ...macros };
  }, [ready, draft]);

  const canSave = !!preview && !saving;

  const handleSave = async () => {
    if (!preview || !user) return;
    try {
      setSaving(true);
      // 1. Update profile with goals + mark onboarded. Optional Q&A fields
      //    (display_name, diet_preference, motivation, and the Phase-2b.3c
      //    custom-plan Q&A block) are only written when the user actually
      //    picked them — spread-guarded so skipping a screen never clobbers
      //    a pre-existing value with null.
      await updateProfile.mutateAsync({
        sex: draft.sex,
        date_of_birth: draft.dobISO,
        height_cm: draft.heightCm,
        activity_level: draft.activity,
        goal: draft.goal,
        daily_calorie_goal: preview.calories,
        protein_goal_g: preview.proteinG,
        carbs_goal_g: preview.carbsG,
        fat_goal_g: preview.fatG,
        ...(draft.displayName ? { display_name: draft.displayName } : {}),
        ...(draft.dietPreference ? { diet_preference: draft.dietPreference } : {}),
        ...(draft.motivation ? { motivation: draft.motivation } : {}),
        ...(draft.mealsPerDay ? { meals_per_day: draft.mealsPerDay } : {}),
        ...(draft.cuisinePreference ? { cuisine_preference: draft.cuisinePreference } : {}),
        ...(draft.cookingTime ? { cooking_time: draft.cookingTime } : {}),
        ...(draft.eatOutFrequency ? { eat_out_frequency: draft.eatOutFrequency } : {}),
        ...(draft.workoutFrequency ? { workout_frequency: draft.workoutFrequency } : {}),
        ...(draft.sleepHours ? { sleep_hours: draft.sleepHours } : {}),
        ...(draft.stressLevel ? { stress_level: draft.stressLevel } : {}),
        ...(draft.biggestChallenge ? { biggest_challenge: draft.biggestChallenge } : {}),
        onboarding_completed_at: new Date().toISOString(),
      });
      // 2. Seed the first weight measurement so Progress tab has a starting point.
      // Validate client-side first — bounds (20-500 kg) catch typos before
      // they become the "start weight" the user's entire progress chart is
      // anchored on. A bad seed value would poison every future delta.
      const measurement = measurementSchema.parse({ weight_kg: draft.weightKg });
      const { error: measErr } = await supabase.from('measurements').insert({
        user_id: user.id,
        ...measurement,
      });
      if (measErr) throw measErr;
      // 3. Clear draft + navigate into the app. The auth gate picks up the updated
      // profile via react-query cache, but we push explicitly for instant UX.
      draft.reset();
      router.replace('/(tabs)');
    } catch (err: unknown) {
      // formatZodError surfaces validation errors as "field: reason"; fall
      // through to the raw message for Supabase / network errors.
      const msg = formatZodError(err);
      Alert.alert(
        'Could not save',
        msg === 'Validation failed.'
          ? (err as Error).message ?? 'Something went wrong.'
          : msg,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.stepHint}>Step 3 of 3</Text>
        <Text style={styles.title}>What&apos;s the goal?</Text>

        <PillSelect
          options={GOAL_OPTIONS}
          value={draft.goal}
          onChange={(v) => draft.set({ goal: v })}
        />

        {preview && (
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>Your daily target</Text>
            <Text style={styles.calories}>{preview.calories.toLocaleString()} kcal</Text>
            <View style={styles.macroRow}>
              <Macro label="Protein" value={preview.proteinG} accent="#059669" />
              <Macro label="Carbs" value={preview.carbsG} accent="#d97706" />
              <Macro label="Fat" value={preview.fatG} accent="#7c3aed" />
            </View>
            <Text style={styles.summaryHint}>
              Based on Mifflin-St Jeor · you can adjust any of these later in Profile.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={[styles.cta, !canSave && styles.ctaDisabled]}
          onPress={handleSave}
          disabled={!canSave}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.ctaText}>Save and start tracking</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Macro({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <View style={styles.macro}>
      <View style={[styles.macroDot, { backgroundColor: accent }]} />
      <Text style={styles.macroValue}>{value}g</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40, gap: 10 },
  stepHint: { fontSize: 13, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 16 },
  summary: {
    marginTop: 24,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#f3f4f6',
    borderRadius: 16,
    padding: 20,
  },
  summaryLabel: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  calories: { fontSize: 36, fontWeight: '700', marginTop: 4, marginBottom: 16 },
  macroRow: { flexDirection: 'row', gap: 16 },
  macro: { flex: 1, alignItems: 'flex-start' },
  macroDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 6 },
  macroValue: { fontSize: 20, fontWeight: '700' },
  macroLabel: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  summaryHint: { fontSize: 12, color: '#9ca3af', marginTop: 16, lineHeight: 18 },
  footer: { paddingHorizontal: 24, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  cta: { backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
