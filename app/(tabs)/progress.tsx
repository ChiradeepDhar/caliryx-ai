/**
 * Calify AI — Progress tab.
 *
 * Three stacked surfaces:
 *   1. Summary stats — current weight, starting weight, delta (kg + %). The
 *      delta is signed and coloured for immediate legibility: green when
 *      trending toward the user's goal direction, amber when moving away.
 *      For a "maintain" goal we don't colour the arrow — any movement is
 *      neutral. Pulls the first + latest measurement rows separately so the
 *      anchor never shifts when the main list paginates.
 *   2. Chart — a pure-RN sparkline of weight over time. No SVG.
 *   3. History — full list of measurement rows, newest first, with every
 *      entered field shown. Delete via long-press → Alert confirmation.
 *
 * The Add button is a full-width primary CTA at the bottom (not a FAB) so
 * new users see it clearly; once the chart fills in they'll be adding less
 * frequently anyway.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MilestoneBanner } from '@/components/milestone-banner';
import { StreakBadge } from '@/components/streak-badge';
import { TrendCard } from '@/components/trend-card';
import { WeightChart, type ChartPoint } from '@/components/weight-chart';
import {
  runInsightRules,
  type Insight,
} from '@/lib/analytics/insights';
import { weeklyCalorieBalance } from '@/lib/analytics/nutrition-trends';
import {
  bestEverByExercise,
  topRecentPRs,
  type LiftPRSummary,
} from '@/lib/analytics/pr-tracker';
import { formatMilestonePostBody, useCreatePost } from '@/lib/posts';
import {
  detectWeightMilestones,
  weightTrend,
} from '@/lib/analytics/progress-trends';
import { useFoodLogsRange } from '@/lib/foods';
import {
  useDeleteMeasurement,
  useFirstMeasurement,
  useLatestMeasurement,
  useMeasurements,
  weightSeries,
  type Measurement,
} from '@/lib/measurements';
import { useProfile } from '@/lib/profile';
import { useAllStrengthSets, useWorkouts } from '@/lib/workouts';

export default function ProgressScreen() {
  const { data: profile } = useProfile();
  const measurements = useMeasurements(60);
  const first = useFirstMeasurement();
  const latest = useLatestMeasurement();
  const deleteMutation = useDeleteMeasurement();
  // 14-day food log window for streak badge + calorie-context card.
  const range = useFoodLogsRange(14);
  // Workout history powers R2 (cadence vs goal). 40 rows is plenty — the rule
  // only looks at the last 7 days. Cache is shared with the Workouts tab.
  const workouts = useWorkouts(40);
  // All strength sets — Phase 2b.7 PR tracker. Single shared cache key, so
  // the workout-details screen and the weekly-recap PR tile reuse this fetch.
  const allStrength = useAllStrengthSets();

  // When the Progress tab regains focus (e.g. after the Add modal dismisses),
  // refetch so the new row appears without the user reloading. Cheap query;
  // react-query de-dupes concurrent requests.
  useFocusEffect(
    useCallback(() => {
      measurements.refetch();
      first.refetch();
      latest.refetch();
      // Also nudge the food-log range — streak + correlation cards stay in
      // sync when the user logs a meal in one tab and comes back here.
      range.refetch();
      // Insights (R2 cadence) want fresh workout count when the user comes
      // back from logging a session.
      workouts.refetch();
      // Personal Records section needs to refresh after a fresh PR.
      allStrength.refetch();
      // measurements / first / latest / range / workouts are stable react-query
      // objects; we intentionally re-run on every focus even if deps haven't
      // technically changed.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const chartPoints: ChartPoint[] = useMemo(() => {
    const series = weightSeries(measurements.data);
    return series.map((s) => ({ at: s.at, value: s.weightKg }));
  }, [measurements.data]);

  // Weight trend (14-day linear regression slope, kg/day). Powers the pace
  // card below and feeds the cross-correlation copy on the calorie card.
  const trend = useMemo(
    () => weightTrend(measurements.data, 14),
    [measurements.data],
  );

  // Calorie balance over the last 7 days vs. the user's daily goal. Feeds
  // the "your eating → your weight" correlation card.
  const balance = useMemo(
    () => weeklyCalorieBalance(range.data ?? [], profile?.daily_calorie_goal ?? null, 7),
    [range.data, profile?.daily_calorie_goal],
  );

  // Deterministic insight rules over the same primitives the trend cards
  // already consume (logs + measurements + workouts + profile). Pure
  // function — re-runs whenever any input identity changes. We render the
  // top 2 by tone priority so the rail can't become a wall of text.
  const insights = useMemo<Insight[]>(
    () =>
      runInsightRules({
        logs: range.data ?? [],
        measurements: measurements.data,
        workouts: workouts.data ?? [],
        profile: profile ?? null,
        // R4 lift-plateau rule consumes the all-time strength history.
        // Cache is shared with the Personal Records section above.
        strengthSets: allStrength.data ?? null,
      }),
    [range.data, measurements.data, workouts.data, profile, allStrength.data],
  );
  const topInsights = useMemo(() => insights.slice(0, 2), [insights]);

  // Top-5 most-recent strength PRs. Sorted by `achievedAt` desc — recency
  // beats raw weight here because a fresh PR is the signal worth showing
  // ("look what you just did"), not a 6-month-old deadlift max. Hides
  // entirely when the user has no strength sets yet.
  const topPRs = useMemo<LiftPRSummary[]>(
    () => topRecentPRs(bestEverByExercise(allStrength.data ?? []), 5),
    [allStrength.data],
  );

  // Weight-based milestones (first kg lost, every 2 kg, goal reached). We
  // don't have a target_weight column yet, so `goal_reached` won't fire
  // without it — the other thresholds still work from start-vs-latest.
  const milestones = useMemo(
    () =>
      detectWeightMilestones({
        firstKg: first.data?.weight_kg ?? null,
        firstAt: first.data?.measured_at ? new Date(first.data.measured_at) : null,
        latestKg: latest.data?.weight_kg ?? null,
        latestAt: latest.data?.measured_at
          ? new Date(latest.data.measured_at)
          : null,
        // No target weight column yet — leave undefined so goal_reached is
        // skipped. Every_2kg + first_kg_lost/gained still evaluate correctly.
        targetKg: null,
        goal: profile?.goal ?? null,
      }),
    [first.data, latest.data, profile?.goal],
  );

  const loading =
    measurements.isLoading || first.isLoading || latest.isLoading;

  const onDelete = (m: Measurement) => {
    Alert.alert(
      'Delete measurement?',
      `From ${new Date(m.measured_at).toLocaleDateString()}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(m.id);
            } catch (e) {
              Alert.alert('Could not delete', (e as Error).message);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={measurements.isRefetching}
            onRefresh={() => {
              measurements.refetch();
              first.refetch();
              latest.refetch();
              range.refetch();
              workouts.refetch();
              allStrength.refetch();
            }}
          />
        }>
        <Text style={styles.title}>Progress</Text>

        {/* Streak badge sits above stats — Progress shares the same retention
            hook as Nutrition. Identical number across tabs reinforces the
            "this is my streak" identity. */}
        <StreakBadge logs={range.data ?? []} />

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : !latest.data ? (
          <EmptyState />
        ) : (
          <>
            <StatsStrip
              latest={latest.data}
              start={first.data}
              goal={profile?.goal ?? null}
            />

            {/* Insights — deterministic rules over the same data the cards
                already use. The "wow, this app sees me" moment. We cap at 2
                to keep the rail scannable; warnings always lead. The whole
                section hides cleanly when no rule has anything to say. */}
            {topInsights.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Insights</Text>
                {topInsights.map((i) => (
                  <InsightCard key={i.id} insight={i} />
                ))}
              </>
            ) : null}

            {/* Pace card — only meaningful once we have enough weight data
                for a regression. When slope is unknown the card hides
                entirely rather than showing filler copy. */}
            <PaceCard
              slopeKgPerDay={trend.slopeKgPerDay}
              goal={profile?.goal ?? null}
            />

            {/* Cross-correlation: calorie balance → weight trend. This is the
                core insight users are paying for — the product mapping what
                they eat to what their body does. */}
            <CalorieContextCard
              calorieBalance={balance}
              slopeKgPerDay={trend.slopeKgPerDay}
              goal={profile?.goal ?? null}
            />

            {/* Weight milestones — celebrate crossings. Each renders as a
                separate banner keyed by threshold so dismissals persist. */}
            {milestones.map((m) => (
              <WeightMilestoneBanner key={milestoneKeyOf(m)} milestone={m} />
            ))}

            {/* Personal Records — top-5 lifts by most-recent PR. Strength
                only. Section hides cleanly when the user has no strength
                history yet (new account, cardio-only training). 🏆 + lift
                name + best weight × reps + estimated 1RM with relative
                date stamp. Tap a row → workout details for the session
                that produced the PR (Phase 2b.8 — closes the loop:
                see PR → tap → see the moment). */}
            {topPRs.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Personal records</Text>
                <View style={styles.list}>
                  {topPRs.map((pr) => (
                    <PRRow
                      key={pr.exerciseId}
                      summary={pr}
                      onPress={() =>
                        router.push({
                          pathname: '/workout/details',
                          params: { id: pr.workoutId },
                        })
                      }
                    />
                  ))}
                </View>
              </>
            ) : null}

            {chartPoints.length > 1 ? (
              <View style={styles.card}>
                <WeightChart points={chartPoints} label="Weight (kg) over time" />
              </View>
            ) : null}
            <Text style={styles.sectionTitle}>History</Text>
            <View style={styles.list}>
              {measurements.data?.map((m) => (
                <MeasurementRow
                  key={m.id}
                  measurement={m}
                  onLongPress={() => onDelete(m)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={() => router.push('/measurement/add')}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}>
          <Text style={styles.ctaText}>+ Add measurement</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/**
 * Computes and displays: current weight, starting weight, signed delta,
 * colour-coded for alignment with the user's goal.
 *
 * Goal-aware colour:
 *   - 'lose' goal + negative delta   → green (progress)
 *   - 'lose' goal + positive delta   → amber (regression)
 *   - 'gain' goal + positive delta   → green
 *   - 'gain' goal + negative delta   → amber
 *   - 'maintain' or unset            → neutral grey (no judgement)
 */
function StatsStrip({
  latest,
  start,
  goal,
}: {
  latest: Measurement;
  start: Measurement | null | undefined;
  goal: 'lose' | 'maintain' | 'gain' | null;
}) {
  const curr = latest.weight_kg;
  const startKg = start?.weight_kg ?? null;
  const hasBoth = curr != null && startKg != null && start?.id !== latest.id;
  const delta = hasBoth ? curr! - startKg! : null;
  const deltaPct =
    hasBoth && startKg !== 0 ? (delta! / startKg!) * 100 : null;

  let tone: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (delta != null) {
    if (goal === 'lose') tone = delta < 0 ? 'positive' : delta > 0 ? 'negative' : 'neutral';
    else if (goal === 'gain') tone = delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral';
  }

  const toneColor =
    tone === 'positive' ? '#059669' : tone === 'negative' ? '#b45309' : '#6b7280';

  return (
    <View style={styles.statsRow}>
      <StatCard
        label="Current"
        value={curr != null ? `${curr.toFixed(1)} kg` : '—'}
        subtitle={new Date(latest.measured_at).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })}
      />
      <StatCard
        label="Starting"
        value={startKg != null ? `${startKg.toFixed(1)} kg` : '—'}
        subtitle={
          start
            ? new Date(start.measured_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })
            : '—'
        }
      />
      <StatCard
        label="Delta"
        value={
          delta != null
            ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`
            : '—'
        }
        subtitle={
          deltaPct != null
            ? `${deltaPct > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`
            : ''
        }
        accent={toneColor}
      />
    </View>
  );
}

function StatCard({
  label,
  value,
  subtitle,
  accent,
}: {
  label: string;
  value: string;
  subtitle: string;
  accent?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent ? { color: accent } : null]}>{value}</Text>
      <Text style={styles.statSubtitle}>{subtitle}</Text>
    </View>
  );
}

/**
 * One row in the history list. Shows the weight front-and-centre, other
 * metrics in a subtle secondary row. Long-press → delete confirmation —
 * discovery cost is high, but most users never delete, and a permanent
 * trash icon would clutter the common case.
 */
function MeasurementRow({
  measurement,
  onLongPress,
}: {
  measurement: Measurement;
  onLongPress: () => void;
}) {
  const m = measurement;
  const extras: string[] = [];
  if (m.body_fat_pct != null) extras.push(`${m.body_fat_pct}% bf`);
  if (m.waist_cm != null) extras.push(`waist ${m.waist_cm}cm`);
  if (m.chest_cm != null) extras.push(`chest ${m.chest_cm}cm`);
  if (m.hips_cm != null) extras.push(`hips ${m.hips_cm}cm`);
  if (m.arm_cm != null) extras.push(`arm ${m.arm_cm}cm`);
  if (m.thigh_cm != null) extras.push(`thigh ${m.thigh_cm}cm`);

  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowValue}>
          {m.weight_kg != null ? `${m.weight_kg.toFixed(1)} kg` : '—'}
        </Text>
        <Text style={styles.rowDate}>
          {new Date(m.measured_at).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
        {extras.length > 0 ? (
          <Text style={styles.rowExtras} numberOfLines={1}>
            {extras.join(' · ')}
          </Text>
        ) : null}
        {m.notes ? (
          <Text style={styles.rowNotes} numberOfLines={2}>
            {m.notes}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No measurements yet</Text>
      <Text style={styles.emptyBody}>
        Tap <Text style={{ fontWeight: '700' }}>+ Add measurement</Text> to
        log your first weigh-in. The chart and trend come alive from your
        second entry onwards.
      </Text>
    </View>
  );
}

/**
 * Renders one insight as a TrendCard. The label is tone-derived so the user
 * gets an at-a-glance sense of urgency before reading the body. We reuse
 * TrendCard rather than a bespoke surface so the visual language matches
 * the Pace + CalorieContext cards directly below.
 */
function InsightCard({ insight }: { insight: Insight }) {
  const label =
    insight.tone === 'warning'
      ? 'Heads up'
      : insight.tone === 'positive'
        ? 'Nice'
        : 'Note';
  return (
    <TrendCard
      label={label}
      value={insight.title}
      hint={insight.body}
      tone={insight.tone}
    />
  );
}

/**
 * One row of the Personal Records section. Compact card mirroring the
 * MeasurementRow pattern — exercise name as headline, "best lift × reps"
 * as the primary number, est. 1RM as the secondary. Achieved-on date is
 * relative ("3 days ago", "last Tuesday") so users register recency without
 * decoding a full timestamp.
 *
 * Tap → caller pushes the user into the workout where they SET this PR
 * (Phase 2b.8). Closing the loop visually anchors the PR to a real moment
 * in their history rather than leaving it as an abstract trophy.
 */
function PRRow({
  summary,
  onPress,
}: {
  summary: LiftPRSummary;
  onPress?: () => void;
}) {
  const fmtKg = (n: number) =>
    Number.isInteger(n) ? `${n}` : n.toFixed(1).replace(/\.0$/, '');
  const relative = formatRelativeDate(new Date(summary.achievedAt));
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.prRow,
        pressed && styles.rowPressed,
      ]}>
      <View style={styles.prRowLeft}>
        <Text style={styles.prTrophy}>🏆</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.prName} numberOfLines={1}>
            {summary.exerciseName}
          </Text>
          <Text style={styles.prSub} numberOfLines={1}>
            {fmtKg(summary.bestWeightKg)} kg × {summary.bestWeightReps}
            {' · '}est. 1RM {fmtKg(summary.est1RM)} kg
          </Text>
        </View>
      </View>
      <Text style={styles.prDate} numberOfLines={1}>
        {relative}
      </Text>
      <Text style={styles.prChevron}>›</Text>
    </Pressable>
  );
}

/**
 * Compact relative-time formatter used by the PR rows. We bias toward
 * recency-first phrasing ("today", "yesterday", "3 days ago") and fall
 * through to a date string after a couple of weeks.
 */
function formatRelativeDate(d: Date): string {
  const now = Date.now();
  const diffMs = now - d.getTime();
  const day = 86_400_000;
  const days = Math.floor(diffMs / day);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 14) return 'last week';
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
}

/**
 * Pace card — describes the user's current weight trajectory as a weekly
 * rate. We show kg/week (not per-day) because it's the number people
 * actually quote to each other, and because sub-day precision overstates
 * the signal in noisy daily data.
 *
 * Hidden entirely when there aren't enough data points yet (trend.slope
 * is null). Tone follows goal alignment: green when slope carries the
 * right sign, amber when it reverses.
 */
function PaceCard({
  slopeKgPerDay,
  goal,
}: {
  slopeKgPerDay: number | null;
  goal: 'lose' | 'maintain' | 'gain' | null;
}) {
  if (slopeKgPerDay == null) return null;
  const kgPerWeek = slopeKgPerDay * 7;
  // Clamp the noise floor — anything under 50 g/week is effectively flat.
  const isFlat = Math.abs(kgPerWeek) < 0.05;

  let tone: 'positive' | 'warning' | 'neutral' = 'neutral';
  let hint = '';
  if (goal === 'lose') {
    tone = kgPerWeek < -0.05 ? 'positive' : kgPerWeek > 0.05 ? 'warning' : 'neutral';
    hint =
      tone === 'positive'
        ? 'Trending down — goal-aligned.'
        : tone === 'warning'
          ? 'Trending up — check this week\u2019s intake.'
          : 'Flat over the last 2 weeks.';
  } else if (goal === 'gain') {
    tone = kgPerWeek > 0.05 ? 'positive' : kgPerWeek < -0.05 ? 'warning' : 'neutral';
    hint =
      tone === 'positive'
        ? 'Trending up — goal-aligned.'
        : tone === 'warning'
          ? 'Trending down — check intake + training load.'
          : 'Flat over the last 2 weeks.';
  } else if (goal === 'maintain') {
    tone = isFlat ? 'positive' : 'warning';
    hint = isFlat ? 'Holding steady — nice.' : 'Drifting — time to re-anchor.';
  }

  const sign = kgPerWeek > 0 ? '+' : kgPerWeek < 0 ? '−' : '';
  const magnitude = Math.abs(kgPerWeek).toFixed(2);
  const value = isFlat ? '\u2248 0 kg/week' : `${sign}${magnitude} kg/week`;
  return <TrendCard label="14-day pace" value={value} hint={hint} tone={tone} />;
}

/**
 * Cross-correlation card — bridges Nutrition and Progress. Correlates the
 * user's 7-day calorie balance with their 14-day weight trend, and phrases
 * the relationship in plain English. This is the insight users are paying
 * for: "what I eat ↔ what happens to my body."
 *
 * Shown only when BOTH signals are available (at least a calorie goal and
 * at least 2 weight points). Otherwise the card is hidden rather than
 * showing half-truths.
 */
function CalorieContextCard({
  calorieBalance,
  slopeKgPerDay,
  goal,
}: {
  calorieBalance: number | null;
  slopeKgPerDay: number | null;
  goal: 'lose' | 'maintain' | 'gain' | null;
}) {
  if (calorieBalance == null || slopeKgPerDay == null) return null;

  const balanceAbs = Math.abs(calorieBalance);
  const balanceSign = calorieBalance > 0 ? 'over' : calorieBalance < 0 ? 'under' : 'at';
  const kgPerWeek = slopeKgPerDay * 7;

  // Tone: the pair is "consistent" when calorie balance direction matches
  // weight direction AND both point at the goal. Mismatches are neutral-
  // informative, not warnings, because the lag between eating and scale is
  // real and multi-day.
  let tone: 'positive' | 'warning' | 'neutral' = 'neutral';
  if (goal === 'lose' && calorieBalance < -50 && kgPerWeek < 0) tone = 'positive';
  else if (goal === 'lose' && calorieBalance > 200 && kgPerWeek > 0) tone = 'warning';
  else if (goal === 'gain' && calorieBalance > 50 && kgPerWeek > 0) tone = 'positive';
  else if (goal === 'gain' && calorieBalance < -200 && kgPerWeek < 0) tone = 'warning';

  const balanceText =
    balanceAbs < 30
      ? 'at your calorie goal'
      : `${balanceAbs.toLocaleString()} kcal/day ${balanceSign} goal`;
  const weightText =
    Math.abs(kgPerWeek) < 0.05
      ? 'your weight is flat'
      : `weight is ${kgPerWeek < 0 ? 'down' : 'up'} ${Math.abs(kgPerWeek).toFixed(
          2,
        )} kg/week`;
  const value = `You're ${balanceText}; ${weightText}.`;
  const hint =
    tone === 'positive'
      ? 'Your eating is showing up on the scale the right way.'
      : tone === 'warning'
        ? 'Intake is outpacing your goal direction — tweak portion or frequency.'
        : 'Small mismatches are normal; give it another week before adjusting.';
  return <TrendCard label="This week" value={value} hint={hint} tone={tone} />;
}

/**
 * Weight-milestone banner. Thin wrapper that maps the typed milestone
 * record to its UI copy + persistent dismissal key. Keeping the mapping in
 * one place means adding a new milestone type is a single-file change.
 *
 * Phase 2c.6: when the user taps Share on the banner, we create a
 * `kind='milestone'` post with the same title + body as the in-app
 * banner, so friends see the celebratory copy verbatim. Failure to
 * post surfaces an Alert via the throw-to-keep-banner contract that
 * MilestoneBanner exposes; success auto-dismisses.
 */
function WeightMilestoneBanner({
  milestone,
}: {
  milestone: ReturnType<typeof detectWeightMilestones>[number];
}) {
  const key = milestoneKeyOf(milestone);
  const copy = milestoneCopy(milestone);
  const createPost = useCreatePost();

  const onShare = async () => {
    try {
      await createPost.mutateAsync({
        body: formatMilestonePostBody(copy.title, copy.body),
        kind: 'milestone',
        ref_id: null,
      });
    } catch (err) {
      Alert.alert('Could not share', (err as Error).message);
      // Re-throw so the banner stays visible — the user can retry.
      throw err;
    }
  };

  return (
    <MilestoneBanner
      milestoneKey={key}
      title={copy.title}
      body={copy.body}
      eligible
      onShare={onShare}
    />
  );
}

function milestoneKeyOf(
  m: ReturnType<typeof detectWeightMilestones>[number],
): string {
  switch (m.kind) {
    case 'first_weigh_in':
      return 'weight_first_weigh_in';
    case 'first_kg_lost':
      return 'weight_first_kg_lost';
    case 'first_kg_gained':
      return 'weight_first_kg_gained';
    case 'every_2kg':
      return `weight_every_2kg_${m.threshold}`;
    case 'goal_reached':
      return 'weight_goal_reached';
  }
}

function milestoneCopy(
  m: ReturnType<typeof detectWeightMilestones>[number],
): { title: string; body: string } {
  switch (m.kind) {
    case 'first_weigh_in':
      return {
        title: 'First weigh-in logged!',
        body: 'Great — from here every entry builds your trend.',
      };
    case 'first_kg_lost':
      return {
        title: 'First kilo down!',
        body: 'A kilo gone is a real signal. Keep doing what\u2019s working.',
      };
    case 'first_kg_gained':
      return {
        title: 'First kilo up!',
        body: 'Your training and nutrition are compounding. Nice.',
      };
    case 'every_2kg':
      return {
        title: `${m.threshold} kg toward your goal!`,
        body: 'Every 2 kg is a meaningful step — saving the moment here.',
      };
    case 'goal_reached':
      return {
        title: 'Goal weight reached!',
        body: 'The hard part now is holding it. You\u2019ve got this.',
      };
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, paddingBottom: 32, gap: 14 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4 },
  loading: { paddingVertical: 40, alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 18, fontWeight: '700', marginTop: 4, color: '#111827' },
  statSubtitle: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  list: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowPressed: { backgroundColor: '#f9fafb' },
  rowValue: { fontSize: 16, fontWeight: '700', color: '#111827' },
  rowDate: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  rowExtras: { fontSize: 12, color: '#374151', marginTop: 4 },
  rowNotes: { fontSize: 12, color: '#9ca3af', marginTop: 4, fontStyle: 'italic' },
  // Personal Records (Phase 2b.7) — same list-row visual language as
  // MeasurementRow above so the section reads as a sibling, not a guest.
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 8,
  },
  prRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prTrophy: { fontSize: 22 },
  prName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  prSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  prDate: { fontSize: 11, color: '#9ca3af', fontWeight: '600' },
  prChevron: {
    fontSize: 22,
    color: '#d1d5db',
    marginLeft: 4,
    lineHeight: 22,
  },
  empty: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
    marginTop: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 8 },
  emptyBody: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  footer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    backgroundColor: '#fff',
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaPressed: { opacity: 0.9 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
