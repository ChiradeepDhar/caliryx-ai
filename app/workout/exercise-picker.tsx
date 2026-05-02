/**
 * Calify AI — exercise picker for the live session.
 *
 * Two surfaces, one screen:
 *   1. Empty query → recents (the user's last 20 distinct exercises). Hands
 *      back the most-likely pick in zero taps for habitual lifters.
 *   2. Non-empty query → ilike search across the catalog, optionally
 *      filtered by category pills.
 *
 * Selection writes the picked exercise to the workout-session store and
 * pops the picker. The session screen reads the store on mount/focus and
 * renders an empty card for the new exercise; the first saved set commits
 * it to the server and de-dupes against the pending list.
 *
 * "Create custom" footer pushes to the custom-exercise form which loops
 * back here on save (so the user can immediately pick what they just made).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  EXERCISE_CATEGORY_LABEL,
  EXERCISE_CATEGORY_ORDER,
  type Exercise,
  type ExerciseCategory,
  useExerciseSearch,
  useRecentExercises,
} from '@/lib/exercises';
import { useTemplateDraftStore } from '@/lib/stores/template-draft';
import { useWorkoutSessionStore } from '@/lib/stores/workout-session';

export default function ExercisePickerScreen() {
  // The picker is reused by both the live session and the template editor.
  // `target` query param dispatches the pick to the right draft store —
  // kept independent so editing a template mid-session can't pollute the
  // active workout's pending list (and vice versa).
  const params = useLocalSearchParams<{ target?: string }>();
  const target: 'session' | 'template' =
    params.target === 'template' ? 'template' : 'session';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ExerciseCategory | null>(null);

  const trimmed = query.trim();
  const search = useExerciseSearch(trimmed, category);
  const recents = useRecentExercises();
  const addPendingSession = useWorkoutSessionStore((s) => s.addPending);
  const addPendingTemplate = useTemplateDraftStore((s) => s.addPending);
  const addPending = target === 'template' ? addPendingTemplate : addPendingSession;

  const showing: 'recents' | 'results' = trimmed.length === 0 ? 'recents' : 'results';
  // For recents we still apply the category filter client-side — the
  // server-side filter already runs for search; no point round-tripping
  // recents if the user just wants to see strength rows.
  const recentsFiltered = (recents.data ?? []).filter(
    (e) => !category || e.category === category,
  );
  const data = showing === 'recents' ? recentsFiltered : search.data ?? [];
  const loading = showing === 'recents' ? recents.isLoading : search.isLoading;

  const onPick = (e: Exercise) => {
    addPending(e);
    router.back();
  };

  const onCreateCustom = () => {
    router.push('/workout/custom-exercise');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Add exercise</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          placeholder="Search exercises (e.g. squat, run)"
          placeholderTextColor="#9ca3af"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      {/* Category pill row — horizontal scroll keeps the layout from
          wrapping awkwardly on narrow phones. "All" first to give the
          unfiltered escape hatch. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}>
        <CategoryPill
          label="All"
          active={category === null}
          onPress={() => setCategory(null)}
        />
        {EXERCISE_CATEGORY_ORDER.map((c) => (
          <CategoryPill
            key={c}
            label={EXERCISE_CATEGORY_LABEL[c]}
            active={category === c}
            onPress={() => setCategory(c)}
          />
        ))}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        {showing === 'recents' ? 'Recent' : 'Results'}
      </Text>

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
                  ? 'No recent exercises yet. Search the catalog or create your own.'
                  : 'No matches. Try a shorter term or create a custom exercise.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          <Pressable onPress={onCreateCustom} style={styles.customRow}>
            <Text style={styles.customPlus}>＋</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.customTitle}>Create custom exercise</Text>
              <Text style={styles.customHint}>
                Add an exercise that isn&apos;t in the library.
              </Text>
            </View>
          </Pressable>
        }
        renderItem={({ item }) => (
          <ExerciseRow exercise={item} onPress={() => onPick(item)} />
        )}
      />
    </SafeAreaView>
  );
}

function CategoryPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.pill, active && styles.pillActive]}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ExerciseRow({
  exercise,
  onPress,
}: {
  exercise: Exercise;
  onPress: () => void;
}) {
  const meta: string[] = [EXERCISE_CATEGORY_LABEL[exercise.category]];
  if (exercise.equipment) meta.push(exercise.equipment);
  // Show first 2 muscle groups, abbreviated — the full list lives on the
  // details surface (TBD).
  const groups = (exercise.muscle_groups ?? []).slice(0, 2);
  if (groups.length) meta.push(groups.join(', '));
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {exercise.name}
          {exercise.is_public ? '' : ' · custom'}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {meta.join(' \u00b7 ')}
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

  searchWrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  searchInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },

  pillRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    flexDirection: 'row',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  pillActive: { backgroundColor: '#111827' },
  pillText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  pillTextActive: { color: '#fff' },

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
