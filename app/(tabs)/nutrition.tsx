import { router } from 'expo-router';
import { useMemo } from 'react';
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

import {
  type FoodLogWithFood,
  type MealType,
  useDailyFoodLogs,
  useDeleteFoodLog,
} from '@/lib/foods';
import {
  MEAL_LABEL,
  MEAL_ORDER,
  macrosForLog,
  totalsByMeal,
  totalsForDay,
} from '@/lib/nutrition/totals';
import { useProfile } from '@/lib/profile';

/**
 * Phase 2b.1 nutrition screen: today's food log, grouped by meal with
 * per-meal + daily totals, plus an "Add" button per meal that deep-links
 * into the food-logging modal with the right meal preselected.
 *
 * Deletion is confirm-then-delete (not swipe — a separate gesture would
 * need a native dep). "Long press" works offline-first: the user sees the
 * row vanish optimistically via react-query invalidation once the RPC
 * returns.
 */
export default function NutritionScreen() {
  const { data: profile } = useProfile();
  const { data: logs, isLoading } = useDailyFoodLogs();

  const grouped = useMemo<Record<MealType, FoodLogWithFood[]>>(() => {
    const out: Record<MealType, FoodLogWithFood[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const l of logs ?? []) out[l.meal_type].push(l);
    return out;
  }, [logs]);

  const day = useMemo(() => totalsForDay(logs ?? []), [logs]);
  const byMeal = useMemo(() => totalsByMeal(logs ?? []), [logs]);

  const calGoal = profile?.daily_calorie_goal ?? 0;
  const proteinGoal = profile?.protein_goal_g ?? 0;
  const carbsGoal = profile?.carbs_goal_g ?? 0;
  const fatGoal = profile?.fat_goal_g ?? 0;
  const calPct = calGoal > 0 ? Math.min(100, (day.calories / calGoal) * 100) : 0;

  const openAdd = (meal: MealType) => {
    router.push({ pathname: '/food/search', params: { meal } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.h1}>Today</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Calories</Text>
          <Text style={styles.cardValue}>
            {day.calories.toLocaleString()}
            {calGoal > 0 ? ` / ${calGoal.toLocaleString()}` : ''} kcal
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${calPct}%` }]} />
          </View>
          <View style={styles.macroSummary}>
            <MacroPill
              label="Protein"
              val={day.proteinG}
              goal={proteinGoal}
              color="#059669"
            />
            <MacroPill label="Carbs" val={day.carbsG} goal={carbsGoal} color="#d97706" />
            <MacroPill label="Fat" val={day.fatG} goal={fatGoal} color="#7c3aed" />
          </View>
        </View>

        {isLoading ? (
          <View style={styles.empty}>
            <ActivityIndicator />
          </View>
        ) : (
          MEAL_ORDER.map((meal) => (
            <MealSection
              key={meal}
              meal={meal}
              logs={grouped[meal]}
              calories={byMeal[meal].calories}
              onAdd={() => openAdd(meal)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function MealSection({
  meal,
  logs,
  calories,
  onAdd,
}: {
  meal: MealType;
  logs: FoodLogWithFood[];
  calories: number;
  onAdd: () => void;
}) {
  return (
    <View style={styles.meal}>
      <View style={styles.mealHeader}>
        <Text style={styles.mealTitle}>{MEAL_LABEL[meal]}</Text>
        <Text style={styles.mealCal}>{calories} kcal</Text>
      </View>

      {logs.length === 0 ? (
        <Text style={styles.mealEmpty}>Nothing logged yet.</Text>
      ) : (
        logs.map((log) => <LogRow key={log.id} log={log} />)
      )}

      <Pressable onPress={onAdd} style={styles.addBtn}>
        <Text style={styles.addBtnText}>＋  Add food</Text>
      </Pressable>
    </View>
  );
}

function LogRow({ log }: { log: FoodLogWithFood }) {
  const del = useDeleteFoodLog();
  const m = macrosForLog(log);

  const onLongPress = () => {
    Alert.alert(
      'Delete this entry?',
      `${log.food.name} (${log.servings} × ${
        log.food.serving_description ?? `${log.food.serving_size_g} g`
      })`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            del
              .mutateAsync({ id: log.id, log_date: log.log_date })
              .catch((e: Error) => Alert.alert('Could not delete', e.message)),
        },
      ],
    );
  };

  return (
    <Pressable onLongPress={onLongPress} delayLongPress={280} style={styles.logRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.logName} numberOfLines={1}>
          {log.food.name}
        </Text>
        <Text style={styles.logSub} numberOfLines={1}>
          {Number(log.servings)} ×{' '}
          {log.food.serving_description ?? `${log.food.serving_size_g} g`} ·{' '}
          <Text style={styles.logMacro}>P {Math.round(m.proteinG)}</Text>{' '}
          <Text style={styles.logMacro}>C {Math.round(m.carbsG)}</Text>{' '}
          <Text style={styles.logMacro}>F {Math.round(m.fatG)}</Text>
        </Text>
      </View>
      <Text style={styles.logCal}>{Math.round(m.calories)}</Text>
    </Pressable>
  );
}

function MacroPill({
  label,
  val,
  goal,
  color,
}: {
  label: string;
  val: number;
  goal: number;
  color: string;
}) {
  return (
    <View style={styles.macroPill}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={styles.macroPillText}>
        {label} {val}
        {goal > 0 ? `/${goal}` : ''}g
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, gap: 14, paddingBottom: 40 },
  h1: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  cardLabel: { fontSize: 13, color: '#6b7280', marginBottom: 6 },
  cardValue: { fontSize: 22, fontWeight: '700' },
  progressTrack: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#111827' },
  macroSummary: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  macroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  macroDot: { width: 7, height: 7, borderRadius: 4 },
  macroPillText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  meal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  mealTitle: { fontSize: 16, fontWeight: '700' },
  mealCal: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  mealEmpty: {
    fontSize: 13,
    color: '#9ca3af',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    gap: 10,
  },
  logName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  logSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  logMacro: { color: '#374151', fontWeight: '600' },
  logCal: { fontSize: 14, fontWeight: '700', color: '#111827' },
  addBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    alignItems: 'flex-start',
  },
  addBtnText: { color: '#111827', fontWeight: '700', fontSize: 14 },
  empty: { paddingVertical: 40, alignItems: 'center' },
});
