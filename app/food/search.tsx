import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type Food, useFoodSearch, useRecentFoods, type MealType } from '@/lib/foods';
import { MEAL_LABEL, MEAL_ORDER } from '@/lib/nutrition/totals';

/**
 * Step 1 of the food-logging flow.
 *
 * Params:
 *   - meal: the meal type to pre-select (breakfast/lunch/dinner/snack).
 *           Users can change it inside the modal with the pill selector.
 *
 * Empty query → show the user's recent foods (fast, already cached from the
 * tab). Non-empty → trigram-indexed ilike search against the public catalog.
 * Tapping a result pushes the Log screen; the "Create custom" row pushes
 * the Custom screen. Both carry the current meal type forward.
 */
export default function FoodSearchScreen() {
  const { meal: mealParam } = useLocalSearchParams<{ meal?: MealType }>();
  const [meal, setMeal] = useState<MealType>(
    MEAL_ORDER.includes(mealParam as MealType)
      ? (mealParam as MealType)
      : 'breakfast',
  );
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const recents = useRecentFoods();
  const search = useFoodSearch(trimmed);

  const showing: 'recents' | 'results' = trimmed.length === 0 ? 'recents' : 'results';
  const data = showing === 'recents' ? recents.data ?? [] : search.data ?? [];
  const loading = showing === 'recents' ? recents.isLoading : search.isLoading;

  const headerLabel = useMemo(
    () => (showing === 'recents' ? 'Recent foods' : 'Results'),
    [showing],
  );

  const onPickFood = (food: Food) => {
    router.push({
      pathname: '/food/log',
      params: { foodId: food.id, meal },
    });
  };

  const onCreateCustom = () => {
    router.push({ pathname: '/food/custom', params: { meal } });
  };

  const onScan = () => {
    router.push({ pathname: '/food/scan', params: { meal } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Add food</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Meal-type pill row */}
      <View style={styles.mealRow}>
        {MEAL_ORDER.map((m) => {
          const active = m === meal;
          return (
            <Pressable
              key={m}
              onPress={() => setMeal(m)}
              style={[styles.mealPill, active && styles.mealPillActive]}>
              <Text style={[styles.mealPillText, active && styles.mealPillTextActive]}>
                {MEAL_LABEL[m]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          placeholder="Search foods (e.g. chicken, oats)"
          placeholderTextColor="#9ca3af"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
        <Pressable onPress={onScan} style={styles.scanBtn} hitSlop={6}>
          <Text style={styles.scanBtnText}>⟋  Scan barcode</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>{headerLabel}</Text>

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator />
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {showing === 'recents'
                  ? 'No recent foods yet. Search or create a custom food.'
                  : 'No matches. Try a shorter term or create a custom food.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          <Pressable onPress={onCreateCustom} style={styles.customRow}>
            <Text style={styles.customPlus}>＋</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.customTitle}>Create custom food</Text>
              <Text style={styles.customHint}>
                Add a food that isn&apos;t in the catalog.
              </Text>
            </View>
          </Pressable>
        }
        renderItem={({ item }) => <FoodRow food={item} onPress={() => onPickFood(item)} />}
      />
    </SafeAreaView>
  );
}

function FoodRow({ food, onPress }: { food: Food; onPress: () => void }) {
  const cals = Math.round(Number(food.calories));
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {food.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {food.brand ? `${food.brand} · ` : ''}
          {food.serving_description ?? `${food.serving_size_g}g`} · {cals} kcal
        </Text>
      </View>
      <Text style={styles.rowChevron}>›</Text>
    </Pressable>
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
  mealRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
  },
  mealPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  mealPillActive: { backgroundColor: '#111827' },
  mealPillText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  mealPillTextActive: { color: '#fff' },
  searchWrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 8 },
  searchInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  scanBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  scanBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  list: { paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 10,
  },
  rowName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  rowSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  rowChevron: { fontSize: 22, color: '#d1d5db' },
  empty: { paddingVertical: 32, paddingHorizontal: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#6b7280', textAlign: 'center' },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginTop: 12,
    backgroundColor: '#f9fafb',
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    gap: 12,
  },
  customPlus: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#111827',
    color: '#fff',
    textAlign: 'center',
    lineHeight: 32,
    fontSize: 18,
    fontWeight: '700',
  },
  customTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  customHint: { fontSize: 13, color: '#6b7280', marginTop: 2 },
});
