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

import { FastingWindowCard } from '@/components/fasting-window-card';
import { MilestoneBanner } from '@/components/milestone-banner';
import { QuickLogShelf } from '@/components/quick-log-shelf';
import { StreakBadge } from '@/components/streak-badge';
import { TrendCard } from '@/components/trend-card';
import {
  reachedStreakMilestone,
  loggingStreak,
} from '@/lib/analytics/streaks';
import { weeklySummary } from '@/lib/analytics/nutrition-trends';
import {
  type FoodLogWithFood,
  type MealType,
  useDailyFoodLogs,
  useDeleteFoodLog,
  useFoodLogsRange,
} from '@/lib/foods';
import {
  MEAL_LABEL,
  MEAL_ORDER,
  macrosForLog,
  totalsByMeal,
  totalsForDay,
  type MacroTotals,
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
  // 14-day window feeds both streak (just needs log_date) and weekly
  // snapshot. One hook, two derived values.
  const range = useFoodLogsRange(14);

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

  // Weekly snapshot feeds the trend card. Uses the 7-day window specifically
  // — the streak badge above needs the broader 14-day view, but the weekly
  // card is about last-7-days behaviour. Memoise the empty-array fallback so
  // downstream useMemos don't thrash on every render while `range.data` is
  // still loading.
  const rangeLogs = useMemo(() => range.data ?? [], [range.data]);
  const weekly = useMemo(
    () =>
      weeklySummary(
        rangeLogs,
        {
          calorieGoal: calGoal || null,
          proteinG: proteinGoal || null,
          carbsG: carbsGoal || null,
          fatG: fatGoal || null,
        },
        7,
      ),
    [rangeLogs, calGoal, proteinGoal, carbsGoal, fatGoal],
  );

  // Which streak milestone did we just cross? Passed to MilestoneBanner so
  // it can decide whether to render given dismissal state.
  const streakDays = useMemo(() => loggingStreak(rangeLogs), [rangeLogs]);
  const hitMilestone = useMemo(() => reachedStreakMilestone(streakDays), [streakDays]);

  const openAdd = (meal: MealType) => {
    router.push({ pathname: '/food/search', params: { meal } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.h1}>Today</Text>

        {/* AI plate-scan CTA (Phase 2f.1). Most visible action on the tab
            because that's the value-add we want users to discover and
            adopt during the beta. Free-tier UX hint sits below. */}
        <Pressable
          onPress={() => router.push('/food/plate-scan')}
          style={styles.scanCta}
        >
          <View style={styles.scanCtaIcon}>
            <Text style={styles.scanCtaIconEmoji}>📸</Text>
          </View>
          <View style={styles.scanCtaText}>
            <Text style={styles.scanCtaTitle}>Scan your plate</Text>
            <Text style={styles.scanCtaSubtitle}>AI estimates calories instantly · 2 free / month</Text>
          </View>
          <Text style={styles.scanCtaArrow}>›</Text>
        </Pressable>

        {/* Streak first — it's the retention hook. Only renders if the user
            has a non-zero streak; otherwise empty-state prompt appears. */}
        <StreakBadge logs={rangeLogs} />

        {/* Milestone banner sits just below the streak badge so the
            celebration reads as context for the number above it. */}
        {hitMilestone ? (
          <MilestoneBanner
            milestoneKey={`streak_${hitMilestone}`}
            title={`${hitMilestone}-day streak unlocked!`}
            body={`You've logged on ${hitMilestone} consecutive days. Keep it rolling.`}
            eligible
          />
        ) : null}

        {/* Fasting / eating-window banner (Pillar 4 — India moat). Renders
            only when the user has picked a fasting protocol. Tapping it
            jumps to the per-field editor so they can change protocol
            without diving through the profile tab. */}
        <FastingWindowCard />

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

        {/* Smart-shelf quick-log rail. Hides itself entirely when the
            user has no logging history yet — new accounts see the meal
            sections below as the only Add path. */}
        <QuickLogShelf />

        {/* Weekly snapshot: avg calories + adherence. Hidden entirely when
            there's nothing to show (zero logs in window or no calorie goal).
            Waiting until users have at least 2 days of data prevents a
            meaningless "0 kcal / day" for new accounts. */}
        <WeeklySnapshot
          avgCalories={weekly.avgCalories}
          calorieBalance={weekly.calorieBalance}
          adherence={weekly.adherence}
          macros={weekly.macros}
          daysLogged={weekly.daysLogged}
          goal={profile?.goal ?? null}
        />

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
              totals={byMeal[meal]}
              onAdd={() => openAdd(meal)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * The weekly snapshot card. Three conditional tones:
 *   - loading: no data yet (initial mount)
 *   - positive: last-7 avg is moving toward goal, or adherence is high
 *   - warning: calories well above goal, or adherence < 50%
 *   - neutral: healthy default, no strong signal either way
 */
function WeeklySnapshot({
  avgCalories,
  calorieBalance,
  adherence,
  macros,
  daysLogged,
  goal,
}: {
  avgCalories: number | null;
  calorieBalance: number | null;
  adherence: number;
  macros: { protein: number | null; carbs: number | null; fat: number | null };
  daysLogged: number;
  goal: 'lose' | 'maintain' | 'gain' | null;
}) {
  // Require ≥ 2 days logged before showing — 1-day "average" is noise.
  if (daysLogged < 2) return null;

  // Headline value: avg calories with ± goal delta when available.
  let value = avgCalories != null ? `${avgCalories.toLocaleString()} kcal/day` : '—';
  let tone: 'positive' | 'warning' | 'neutral' = 'neutral';
  let hint = `Logged ${daysLogged}/7 days`;

  if (calorieBalance != null) {
    const abs = Math.abs(calorieBalance);
    const sign = calorieBalance > 0 ? '+' : '−';
    value = `${avgCalories?.toLocaleString() ?? '—'} kcal (${sign}${abs.toLocaleString()} vs goal)`;
    // Goal-aware tone:
    //  - 'lose' + under goal      → positive
    //  - 'lose' + over goal > 200 → warning (rough daily noise floor)
    //  - 'gain' + over goal       → positive
    //  - 'gain' + under goal > 200 → warning
    if (goal === 'lose') {
      if (calorieBalance <= -50) tone = 'positive';
      else if (calorieBalance >= 200) tone = 'warning';
    } else if (goal === 'gain') {
      if (calorieBalance >= 50) tone = 'positive';
      else if (calorieBalance <= -200) tone = 'warning';
    }
    hint =
      `Logged ${daysLogged}/7 days` +
      (tone === 'positive'
        ? ' · on track for your goal.'
        : tone === 'warning'
          ? ' · trending away from goal.'
          : '');
  }

  // Macro adherence line: "Hit protein 5/7 days"
  const proteinHitDays =
    macros.protein != null ? Math.round(macros.protein * 7) : null;
  const macroHint =
    proteinHitDays != null && proteinHitDays > 0
      ? `Hit your protein goal ${proteinHitDays}/7 days.`
      : undefined;

  return (
    <>
      <TrendCard label="Weekly average" value={value} hint={hint} tone={tone} />
      {macroHint ? (
        <TrendCard label="Protein adherence" value={macroHint} tone="neutral" />
      ) : null}
      {adherence < 0.5 ? (
        <TrendCard
          label="Consistency"
          value={`${Math.round(adherence * 100)}% — log more often for sharper insights`}
          tone="warning"
        />
      ) : null}
    </>
  );
}

function MealSection({
  meal,
  logs,
  totals,
  onAdd,
}: {
  meal: MealType;
  logs: FoodLogWithFood[];
  /** Pre-computed macro totals for this meal (Phase 2b.12). */
  totals: MacroTotals;
  onAdd: () => void;
}) {
  // Kcal-weighted macro split for the stacked bar. Atwater factors:
  // protein 4 / carbs 4 / fat 9 kcal/g. We weight by KCAL contribution
  // (not raw grams) so the bar visually matches what the user perceives
  // as "this meal is mostly fat" — a meal that's 30g protein + 30g fat
  // looks balanced by gram count but is 270 kcal fat vs 120 kcal
  // protein, which the bar correctly reflects.
  const proteinKcal = totals.proteinG * 4;
  const carbsKcal = totals.carbsG * 4;
  const fatKcal = totals.fatG * 9;
  const kcalSum = proteinKcal + carbsKcal + fatKcal;
  const showBar = kcalSum > 0;
  const proteinPct = showBar ? (proteinKcal / kcalSum) * 100 : 0;
  const carbsPct = showBar ? (carbsKcal / kcalSum) * 100 : 0;
  const fatPct = showBar ? (fatKcal / kcalSum) * 100 : 0;

  return (
    <View style={styles.meal}>
      <View style={styles.mealHeader}>
        <Text style={styles.mealTitle}>{MEAL_LABEL[meal]}</Text>
        <Text style={styles.mealCal}>{totals.calories} kcal</Text>
      </View>

      {/* Per-meal macro breakdown (Phase 2b.12). Renders only when the
          meal has at least one logged item so empty meals stay clean.
          Three-up text line + a 4px stacked bar visualising the
          kcal-weighted P / C / F split. */}
      {showBar ? (
        <View style={styles.mealMacros}>
          <Text style={styles.mealMacroLine}>
            <Text style={[styles.mealMacroChip, { color: '#059669' }]}>
              P {totals.proteinG}g
            </Text>
            <Text style={styles.mealMacroSep}>{' · '}</Text>
            <Text style={[styles.mealMacroChip, { color: '#d97706' }]}>
              C {totals.carbsG}g
            </Text>
            <Text style={styles.mealMacroSep}>{' · '}</Text>
            <Text style={[styles.mealMacroChip, { color: '#7c3aed' }]}>
              F {totals.fatG}g
            </Text>
          </Text>
          <View style={styles.mealMacroBar}>
            <View
              style={[
                styles.mealMacroSegment,
                { width: `${proteinPct}%`, backgroundColor: '#059669' },
              ]}
            />
            <View
              style={[
                styles.mealMacroSegment,
                { width: `${carbsPct}%`, backgroundColor: '#d97706' },
              ]}
            />
            <View
              style={[
                styles.mealMacroSegment,
                { width: `${fatPct}%`, backgroundColor: '#7c3aed' },
              ]}
            />
          </View>
        </View>
      ) : null}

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
  // Phase 2b.12 — per-meal macro breakdown.
  mealMacros: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 6,
  },
  mealMacroLine: { fontSize: 12, color: '#6b7280' },
  mealMacroChip: { fontWeight: '700' },
  mealMacroSep: { color: '#cbd5e1' },
  mealMacroBar: {
    flexDirection: 'row',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#f3f4f6',
    overflow: 'hidden',
  },
  mealMacroSegment: { height: '100%' },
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

  // AI plate-scan CTA (Phase 2f.1). Mint-accent gradient-ish background,
  // photo emoji on the left, arrow on the right — telegraphs "tap me" by
  // pure layout convention. Spans full width by default.
  scanCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    shadowColor: '#10b981',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  scanCtaIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanCtaIconEmoji: { fontSize: 22 },
  scanCtaText: { flex: 1 },
  scanCtaTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0d1f1c',
    marginBottom: 2,
  },
  scanCtaSubtitle: { fontSize: 12, color: '#087c61', fontWeight: '500' },
  scanCtaArrow: { fontSize: 28, color: '#087c61', fontWeight: '300' },
});
