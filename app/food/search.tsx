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

import {
  CUISINE_LABEL,
  cuisineBoost,
  dietTagsForPreference,
  type Food,
  isCuisineRankingActive,
  useFoodSearch,
  useRecentFoods,
  type MealType,
} from '@/lib/foods';
import { MEAL_LABEL, MEAL_ORDER } from '@/lib/nutrition/totals';
import { useProfile } from '@/lib/profile';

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
  // Apply the user's diet preference as a default filter on catalog
  // searches. `showAll` is a local toggle that lets a veg user peek at
  // non-veg results without changing their profile.
  const [showAll, setShowAll] = useState(false);
  // Local opt-out for cuisine ranking. Off-by-default (we trust the user's
  // saved preference), but a session toggle is useful for testing or
  // browsing outside one's region without flipping the profile column.
  const [disableCuisineRanking, setDisableCuisineRanking] = useState(false);
  const { data: profile } = useProfile();
  const dietFilter = showAll
    ? null
    : dietTagsForPreference(profile?.diet_preference);
  const recents = useRecentFoods();
  // Cuisine ranking is a soft preference: results that match the user's
  // chosen region (north_indian → roti/paratha; south_indian → idli/dosa;
  // etc.) bubble to the top, but nothing is filtered out. See
  // applyCuisineRanking in lib/foods.ts.
  const cuisinePref = disableCuisineRanking ? null : profile?.cuisine_preference ?? null;
  const search = useFoodSearch(trimmed, dietFilter, cuisinePref);
  // Whether the ranking is *actually* doing something. `pan_indian` and
  // `no_preference` are valid choices that intentionally apply no boost.
  const cuisineActive = isCuisineRankingActive(cuisinePref);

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

      {/* Diet filter status line: visible only when a filter is active.
          Lets the user see that their search is constrained and flip it off
          for a single session without changing their profile default. */}
      {dietTagsForPreference(profile?.diet_preference) && (
        <View style={styles.dietRow}>
          <Text style={styles.dietText}>
            {showAll ? 'Showing all foods' : `Filtered to ${labelForPref(profile?.diet_preference)}`}
          </Text>
          <Pressable onPress={() => setShowAll((v) => !v)} hitSlop={8}>
            <Text style={styles.dietToggle}>{showAll ? 'Re-apply filter' : 'Show all'}</Text>
          </Pressable>
        </View>
      )}

      {/* Cuisine ranking status line. Visible only when the user's saved
          cuisine_preference actually triggers a boost (i.e. not pan_indian
          / no_preference / null). Same UX as the diet row above —
          transparent + togglable for the session. */}
      {profile?.cuisine_preference && isCuisineRankingActive(profile.cuisine_preference) && (
        <View style={styles.dietRow}>
          <Text style={styles.dietText}>
            {disableCuisineRanking
              ? 'Cuisine ranking off'
              : `Sorted: ${CUISINE_LABEL[profile.cuisine_preference]} first`}
          </Text>
          <Pressable
            onPress={() => setDisableCuisineRanking((v) => !v)}
            hitSlop={8}>
            <Text style={styles.dietToggle}>
              {disableCuisineRanking ? 'Re-apply' : 'Disable'}
            </Text>
          </Pressable>
        </View>
      )}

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
        renderItem={({ item }) => (
          <FoodRow
            food={item}
            // Only show the regional pill for catalog results (not recents),
            // and only when the ranking is actually active for this user.
            regional={
              showing === 'results' && cuisineActive && cuisineBoost(item, cuisinePref) === 1
            }
            onPress={() => onPickFood(item)}
          />
        )}
      />
    </SafeAreaView>
  );
}

// Short human-readable label for the active diet filter, shown in the
// filter-status row. Returns `null` for non_veg / missing preference which
// the caller already handles by hiding the row entirely.
function labelForPref(pref: string | null | undefined): string {
  switch (pref) {
    case 'veg':
      return 'vegetarian';
    case 'eggetarian':
      return 'eggetarian';
    case 'pescetarian':
      return 'pescetarian (fish OK)';
    default:
      return 'your diet';
  }
}

function FoodRow({
  food,
  regional = false,
  onPress,
}: {
  food: Food;
  /** True when this row was boosted by the active cuisine preference. */
  regional?: boolean;
  onPress: () => void;
}) {
  const cals = Math.round(Number(food.calories));
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={{ flex: 1 }}>
        <View style={styles.rowNameLine}>
          <Text style={styles.rowName} numberOfLines={1}>
            {food.name}
          </Text>
          {regional ? (
            <View style={styles.regionalPill}>
              <Text style={styles.regionalPillText}>Regional</Text>
            </View>
          ) : null}
        </View>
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
  dietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  dietText: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  dietToggle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
    textDecorationLine: 'underline',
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
  rowNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowName: { fontSize: 15, fontWeight: '600', color: '#111827', flexShrink: 1 },
  regionalPill: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  regionalPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400e',
    letterSpacing: 0.3,
  },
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
