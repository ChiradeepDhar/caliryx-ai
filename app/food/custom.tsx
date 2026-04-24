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

import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { useCreateFood, useLogFood, type MealType } from '@/lib/foods';
import { MEAL_LABEL, MEAL_ORDER } from '@/lib/nutrition/totals';
import { formatZodError } from '@/lib/validation/schemas';

// The numeric-pad TextInputs on this screen (serving size, calories, macros)
// have no return key, so we attach an iOS accessory bar with a Done button.
const DONE_ACCESSORY_ID = 'food-custom-done';

/**
 * Step 3 (branch) of the food-logging flow: create a custom food and
 * optionally log it immediately.
 *
 * Params:
 *   - meal: meal type to pre-select for the log step. Defaults to breakfast.
 *
 * Fields are deliberately minimal: name + per-serving macros + serving
 * description. Fiber/sugar/sodium stay null — expanding the form later is
 * additive. Carbs default to 0 if left blank so "water" or "coffee (black)"
 * can be logged without ceremony.
 */
export default function CustomFoodScreen() {
  const { meal: mealParam, barcode: barcodeParam } = useLocalSearchParams<{
    meal?: MealType;
    barcode?: string;
  }>();
  const meal: MealType = MEAL_ORDER.includes(mealParam as MealType)
    ? (mealParam as MealType)
    : 'breakfast';
  // Passed in when the user arrives here via a failed barcode scan — we
  // persist it on the new food so the next scan of the same product hits
  // the local cache path in useResolveBarcode (no OFF round-trip).
  const barcode = typeof barcodeParam === 'string' ? barcodeParam : null;

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [servingDesc, setServingDesc] = useState('');
  const [servingG, setServingG] = useState('100');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const createFood = useCreateFood();
  const logFood = useLogFood();

  const parsed = useMemo(() => {
    const parseNum = (s: string, opts: { required?: boolean } = {}) => {
      const trimmed = s.trim();
      if (trimmed === '') return opts.required ? null : 0;
      const n = Number(trimmed.replace(',', '.'));
      if (!Number.isFinite(n) || n < 0) return null;
      return n;
    };
    const servingGNum = parseNum(servingG, { required: true });
    const caloriesNum = parseNum(calories, { required: true });
    const proteinNum = parseNum(protein);
    const carbsNum = parseNum(carbs);
    const fatNum = parseNum(fat);
    if (name.trim().length < 2) return null;
    if (servingGNum === null || servingGNum <= 0) return null;
    if (caloriesNum === null) return null;
    if (proteinNum === null || carbsNum === null || fatNum === null) return null;
    return {
      name: name.trim(),
      brand: brand.trim() || null,
      barcode,
      serving_description: servingDesc.trim() || null,
      serving_size_g: servingGNum,
      calories: caloriesNum,
      protein_g: proteinNum,
      carbs_g: carbsNum,
      fat_g: fatNum,
    };
  }, [name, brand, barcode, servingDesc, servingG, calories, protein, carbs, fat]);

  const busy = createFood.isPending || logFood.isPending;

  const onSaveAndLog = async () => {
    if (!parsed) return;
    try {
      const food = await createFood.mutateAsync(parsed);
      await logFood.mutateAsync({
        foodId: food.id,
        mealType: meal,
        servings: 1,
      });
      router.dismissAll();
    } catch (e) {
      // Zod validation errors come out of the mutation via .parse() — surface
      // the field name + reason so the user knows which input to fix.
      const msg = formatZodError(e);
      Alert.alert(
        'Could not save custom food',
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
        <Text style={styles.title}>Custom food</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}>
        {barcode ? (
          <View style={styles.barcodeBanner}>
            <Text style={styles.barcodeLabel}>Scanned barcode</Text>
            <Text style={styles.barcodeValue}>{barcode}</Text>
            <Text style={styles.barcodeHint}>
              This product wasn&apos;t in Open Food Facts. Fill in the details
              and we&apos;ll remember it for next time.
            </Text>
          </View>
        ) : null}

        <Field label="Name" required>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Protein shake"
            placeholderTextColor="#9ca3af"
            style={styles.input}
            autoCapitalize="sentences"
          />
        </Field>

        <Field label="Brand (optional)">
          <TextInput
            value={brand}
            onChangeText={setBrand}
            placeholder="e.g. Optimum Nutrition"
            placeholderTextColor="#9ca3af"
            style={styles.input}
          />
        </Field>

        <Field label="Serving description (optional)">
          <TextInput
            value={servingDesc}
            onChangeText={setServingDesc}
            placeholder="e.g. 1 scoop (30 g)"
            placeholderTextColor="#9ca3af"
            style={styles.input}
          />
        </Field>

        <Field label="Serving size (g)" required>
          <TextInput
            value={servingG}
            onChangeText={setServingG}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="100"
            placeholderTextColor="#9ca3af"
            inputAccessoryViewID={DONE_ACCESSORY_ID}
          />
        </Field>

        <View style={styles.macroGrid}>
          <Field label="Calories" required grid>
            <TextInput
              value={calories}
              onChangeText={setCalories}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ACCESSORY_ID}
            />
          </Field>
          <Field label="Protein (g)" grid>
            <TextInput
              value={protein}
              onChangeText={setProtein}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ACCESSORY_ID}
            />
          </Field>
        </View>
        <View style={styles.macroGrid}>
          <Field label="Carbs (g)" grid>
            <TextInput
              value={carbs}
              onChangeText={setCarbs}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ACCESSORY_ID}
            />
          </Field>
          <Field label="Fat (g)" grid>
            <TextInput
              value={fat}
              onChangeText={setFat}
              keyboardType="decimal-pad"
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#9ca3af"
              inputAccessoryViewID={DONE_ACCESSORY_ID}
            />
          </Field>
        </View>

        <Text style={styles.note}>
          Saved to your private catalog. Only you can see or edit it.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onSaveAndLog}
          disabled={!parsed || busy}
          style={[styles.primary, (!parsed || busy) && styles.primaryDisabled]}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>Save & add to {MEAL_LABEL[meal]}</Text>
          )}
        </Pressable>
      </View>

      <KeyboardDoneBar nativeID={DONE_ACCESSORY_ID} />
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
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {children}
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
  field: { marginBottom: 10 },
  fieldGrid: { flex: 1 },
  label: {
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
  macroGrid: { flexDirection: 'row', gap: 10 },
  note: { fontSize: 12, color: '#9ca3af', marginTop: 10 },
  barcodeBanner: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  barcodeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  barcodeValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  barcodeHint: { fontSize: 12, color: '#6b7280', marginTop: 6 },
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
