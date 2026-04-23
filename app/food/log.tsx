import { router, useLocalSearchParams } from 'expo-router';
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
import { useQuery } from '@tanstack/react-query';

import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { type MealType, useLogFood, type Food } from '@/lib/foods';
import { MEAL_LABEL, MEAL_ORDER } from '@/lib/nutrition/totals';
import { supabase } from '@/lib/supabase';

// Stable id for the iOS InputAccessoryView on this screen.
const DONE_ACCESSORY_ID = 'food-log-done';

/**
 * Step 2 of the food-logging flow.
 *
 * Params:
 *   - foodId: UUID of the food to log (required).
 *   - meal:   meal type (optional; defaults to breakfast if missing).
 *
 * Fetches the food row directly by id (one round-trip, cheap; a dedicated
 * hook in lib/foods.ts would be over-abstraction for a single call site).
 * User picks servings → we multiply macros live for the preview, then insert
 * a food_log row and dismiss back to Nutrition.
 */
export default function FoodLogScreen() {
  const { foodId, meal: mealParam } = useLocalSearchParams<{
    foodId?: string;
    meal?: MealType;
  }>();

  const [meal, setMeal] = useState<MealType>(
    MEAL_ORDER.includes(mealParam as MealType)
      ? (mealParam as MealType)
      : 'breakfast',
  );
  const [servingsText, setServingsText] = useState('1');

  const { data: food, isLoading } = useQuery<Food | null>({
    queryKey: ['food', foodId],
    enabled: !!foodId,
    queryFn: async () => {
      if (!foodId) return null;
      const { data, error } = await supabase
        .from('foods')
        .select('*')
        .eq('id', foodId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const log = useLogFood();

  const parsedServings = useMemo(() => {
    const n = Number(servingsText.replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) return null;
    // food_logs.servings is numeric(6,3). Cap at a sane upper bound — helps
    // catch typos like "10" when "1.0" was meant on an international keyboard.
    if (n > 100) return null;
    return n;
  }, [servingsText]);

  const preview = useMemo(() => {
    if (!food || parsedServings === null) return null;
    const s = parsedServings;
    return {
      calories: Math.round(Number(food.calories) * s),
      proteinG: Math.round(Number(food.protein_g) * s),
      carbsG: Math.round(Number(food.carbs_g) * s),
      fatG: Math.round(Number(food.fat_g) * s),
    };
  }, [food, parsedServings]);

  const onAdd = async () => {
    if (!food || parsedServings === null) return;
    try {
      await log.mutateAsync({
        foodId: food.id,
        mealType: meal,
        servings: parsedServings,
      });
      // Dismiss the whole modal stack back to the parent tab.
      router.dismissAll();
    } catch (e) {
      Alert.alert('Could not log food', (e as Error).message);
    }
  };

  if (isLoading || !food) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  const canSubmit = parsedServings !== null && !log.isPending;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Log food</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        <Text style={styles.foodName}>{food.name}</Text>
        {food.brand ? <Text style={styles.foodBrand}>{food.brand}</Text> : null}
        <Text style={styles.foodServing}>
          Serving: {food.serving_description ?? `${food.serving_size_g} g`}
        </Text>

        <Text style={styles.label}>Meal</Text>
        <View style={styles.mealRow}>
          {MEAL_ORDER.map((m) => {
            const active = m === meal;
            return (
              <Pressable
                key={m}
                onPress={() => setMeal(m)}
                style={[styles.mealPill, active && styles.mealPillActive]}>
                <Text
                  style={[styles.mealPillText, active && styles.mealPillTextActive]}>
                  {MEAL_LABEL[m]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Servings</Text>
        <TextInput
          value={servingsText}
          onChangeText={setServingsText}
          keyboardType="decimal-pad"
          style={styles.input}
          placeholder="1"
          placeholderTextColor="#9ca3af"
          selectTextOnFocus
          // iOS's decimal-pad has no return key — attach a "Done" toolbar
          // so users can dismiss without tapping elsewhere on the screen.
          inputAccessoryViewID={DONE_ACCESSORY_ID}
        />
        {parsedServings === null ? (
          <Text style={styles.hintError}>Enter a number between 0 and 100.</Text>
        ) : (
          <Text style={styles.hint}>
            {parsedServings} × {food.serving_description ?? `${food.serving_size_g} g`}
          </Text>
        )}

        {preview ? (
          <View style={styles.previewCard}>
            <Text style={styles.previewLabel}>This log will add</Text>
            <Text style={styles.previewCals}>{preview.calories} kcal</Text>
            <View style={styles.macroRow}>
              <Macro label="P" val={preview.proteinG} color="#059669" />
              <Macro label="C" val={preview.carbsG} color="#d97706" />
              <Macro label="F" val={preview.fatG} color="#7c3aed" />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onAdd}
          disabled={!canSubmit}
          style={[styles.primary, !canSubmit && styles.primaryDisabled]}>
          {log.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Add to {MEAL_LABEL[meal]}</Text>
          )}
        </Pressable>
      </View>

      <KeyboardDoneBar nativeID={DONE_ACCESSORY_ID} />
    </SafeAreaView>
  );
}

function Macro({ label, val, color }: { label: string; val: number; color: string }) {
  return (
    <View style={styles.macro}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={styles.macroText}>
        {label} {val}g
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  container: { padding: 20, paddingBottom: 32, gap: 10 },
  foodName: { fontSize: 22, fontWeight: '700' },
  foodBrand: { fontSize: 14, color: '#6b7280', marginTop: -4 },
  foodServing: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 14,
  },
  mealRow: { flexDirection: 'row', gap: 8 },
  mealPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  mealPillActive: { backgroundColor: '#111827' },
  mealPillText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  mealPillTextActive: { color: '#fff' },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    color: '#111827',
  },
  hint: { fontSize: 13, color: '#6b7280' },
  hintError: { fontSize: 13, color: '#b91c1c' },
  previewCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  previewLabel: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  previewCals: { fontSize: 28, fontWeight: '700', marginTop: 2 },
  macroRow: { flexDirection: 'row', gap: 16, marginTop: 10 },
  macro: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroText: { fontSize: 13, color: '#374151', fontWeight: '600' },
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
