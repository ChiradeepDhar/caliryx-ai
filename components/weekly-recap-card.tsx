/**
 * Calify AI — weekly recap presentation.
 *
 * Two surfaces sharing a single data shape (`WeeklyRecap`):
 *
 *   - `<WeeklyRecapBanner />` — compact card for the Home tab. Tappable.
 *     Shows the headline numbers (workouts, weight delta, days logged) plus
 *     a "tap to expand" affordance. Hides if there's nothing meaningful to
 *     show (no logs, no measurements, no workouts).
 *
 *   - `<WeeklyRecapHero />` — full-screen styled card used as the share-
 *     capture target on the recap modal. Self-contained styling with
 *     fixed dimensions so it renders pixel-identical in-app and on the
 *     captured PNG.
 *
 * Why one file: the two variants must agree on number formatting and copy
 * exactly. If a user taps the banner showing "+0.4 kg" and the modal says
 * "0.40 kg" the trust dies. Sharing the formatters guarantees parity.
 *
 * Both surfaces are pure: receive a `WeeklyRecap` (already computed by
 * `buildWeeklyRecap`) plus a couple of optional adornments (logo, brand).
 * No data fetching here.
 */
import { forwardRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
} from 'react-native';

import type { WeeklyRecap } from '@/lib/analytics/weekly-recap';

/* ------------------------------------------------------------------------- */
/* Formatters — shared by both variants so numbers match exactly             */
/* ------------------------------------------------------------------------- */

function formatKgDelta(kg: number | null): string {
  if (kg == null) return '—';
  if (Math.abs(kg) < 0.05) return '≈ 0 kg';
  const sign = kg > 0 ? '+' : '−';
  return `${sign}${Math.abs(kg).toFixed(2)} kg`;
}

function formatCalDelta(kcalPerDay: number | null): string {
  if (kcalPerDay == null) return '—';
  const rounded = Math.round(kcalPerDay);
  if (Math.abs(rounded) < 30) return 'on goal';
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded)} kcal/day`;
}

function formatBurnTotal(kcal: number | null | undefined): string {
  if (kcal == null) return '—';
  if (kcal < 1) return '0 kcal';
  return `${Math.round(kcal).toLocaleString()} kcal`;
}

/* ------------------------------------------------------------------------- */
/* Tone helpers                                                              */
/* ------------------------------------------------------------------------- */

/**
 * Tone for the weight-delta tile, given the user's goal. Green when the
 * scale moved in the goal direction; amber when it moved against; grey
 * when it didn't move enough to draw a conclusion.
 */
function weightDeltaTone(
  kg: number | null,
  goal: 'lose' | 'maintain' | 'gain' | null | undefined,
): 'positive' | 'warning' | 'neutral' {
  if (kg == null || Math.abs(kg) < 0.05) return 'neutral';
  if (goal === 'lose') return kg < 0 ? 'positive' : 'warning';
  if (goal === 'gain') return kg > 0 ? 'positive' : 'warning';
  // maintain or unset → flat is good, drift is informational only
  if (goal === 'maintain') return Math.abs(kg) < 0.5 ? 'positive' : 'warning';
  return 'neutral';
}

const TONE_COLOR: Record<'positive' | 'warning' | 'neutral', string> = {
  positive: '#059669',
  warning: '#b45309',
  neutral: '#6b7280',
};

/* ------------------------------------------------------------------------- */
/* Banner variant — compact card for Home                                    */
/* ------------------------------------------------------------------------- */

type BannerProps = {
  recap: WeeklyRecap;
  burnKcal: number | null;
  goal: 'lose' | 'maintain' | 'gain' | null | undefined;
  onPress?: PressableProps['onPress'];
};

/**
 * Hide the banner entirely when the week is empty (no logs, no workouts,
 * no weigh-in). Showing "0 / 0 / 0" wastes Home real estate and feels
 * accusatory to a brand-new user. Better to wait until they've actually
 * done something this week.
 */
export function isRecapWorthShowing(recap: WeeklyRecap): boolean {
  if (recap.daysLogged > 0) return true;
  if (recap.workoutCount > 0) return true;
  if (recap.weightDeltaKg != null && Math.abs(recap.weightDeltaKg) >= 0.05) return true;
  // A PR alone is enough — even a strength-only user with no food logs and
  // no weigh-ins still earned a recap when they hit a lifetime best.
  if (recap.prsThisWeek > 0) return true;
  return false;
}

export function WeeklyRecapBanner({
  recap,
  burnKcal,
  goal,
  onPress,
}: BannerProps) {
  if (!isRecapWorthShowing(recap)) return null;

  const wTone = weightDeltaTone(recap.weightDeltaKg, goal);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        bannerStyles.card,
        pressed && bannerStyles.cardPressed,
      ]}>
      <View style={bannerStyles.headerRow}>
        <Text style={bannerStyles.eyebrow}>This week</Text>
        <Text style={bannerStyles.windowLabel}>{recap.windowLabel}</Text>
      </View>

      <View style={bannerStyles.tilesRow}>
        <Tile
          value={`${recap.workoutCount}`}
          label={`workout${recap.workoutCount === 1 ? '' : 's'}`}
        />
        <Tile
          value={formatKgDelta(recap.weightDeltaKg)}
          label="weight"
          color={TONE_COLOR[wTone]}
        />
        <Tile value={`${recap.daysLogged}/7`} label="days logged" />
      </View>

      <View style={bannerStyles.footerRow}>
        <Text style={bannerStyles.footerHint}>
          {recap.prsThisWeek > 0
            ? `🏆 ${recap.prsThisWeek} PR${recap.prsThisWeek === 1 ? '' : 's'} this week · tap to share`
            : burnKcal != null && burnKcal > 0
              ? `${formatBurnTotal(burnKcal)} burned · tap to share`
              : 'Tap to see the full week and share'}
        </Text>
        <Text style={bannerStyles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

function Tile({
  value,
  label,
  color,
}: {
  value: string;
  label: string;
  color?: string;
}) {
  return (
    <View style={bannerStyles.tile}>
      <Text style={[bannerStyles.tileValue, color ? { color } : null]}>
        {value}
      </Text>
      <Text style={bannerStyles.tileLabel}>{label}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------------- */
/* Hero variant — full-screen capture target for share                       */
/* ------------------------------------------------------------------------- */

type HeroProps = {
  recap: WeeklyRecap;
  burnKcal: number | null;
  goal: 'lose' | 'maintain' | 'gain' | null | undefined;
  /** User's display name, shown atop the hero. Optional. */
  displayName?: string | null;
};

/**
 * Forward-ref so the parent screen can pass the captured ref to view-shot.
 * Width is fixed at 360 to give react-native-view-shot a deterministic
 * canvas — without this, the captured PNG can vary by device pixel ratio.
 *
 * Layout:
 *   - Eyebrow ("Calify · This week") + window label
 *   - Optional name greeting
 *   - Big numbers grid (workouts, weight delta, days logged, avg cal)
 *   - Streak + protein consistency footer line
 *   - Brand footer
 */
export const WeeklyRecapHero = forwardRef<View, HeroProps>(
  function WeeklyRecapHero({ recap, burnKcal, goal, displayName }, ref) {
    const wTone = weightDeltaTone(recap.weightDeltaKg, goal);

    const calDelta = formatCalDelta(recap.calorieGoalDelta);
    const calTone: 'positive' | 'warning' | 'neutral' =
      recap.calorieGoalDelta == null
        ? 'neutral'
        : Math.abs(recap.calorieGoalDelta) < 30
          ? 'positive'
          : 'neutral';

    return (
      <View ref={ref} collapsable={false} style={heroStyles.card}>
        <View style={heroStyles.headerRow}>
          <Text style={heroStyles.brand}>Calify · This week</Text>
          <Text style={heroStyles.windowLabel}>{recap.windowLabel}</Text>
        </View>

        {displayName ? (
          <Text style={heroStyles.greeting}>{displayName}&rsquo;s recap</Text>
        ) : null}

        <View style={heroStyles.gridRow}>
          <HeroTile
            big={`${recap.workoutCount}`}
            label={`workout${recap.workoutCount === 1 ? '' : 's'}`}
            sub={burnKcal && burnKcal > 0 ? formatBurnTotal(burnKcal) : ''}
          />
          <HeroTile
            big={formatKgDelta(recap.weightDeltaKg)}
            label="weight change"
            color={TONE_COLOR[wTone]}
            sub={
              recap.weightStartKg != null && recap.weightEndKg != null
                ? `${recap.weightStartKg.toFixed(1)} → ${recap.weightEndKg.toFixed(1)} kg`
                : 'log a weigh-in'
            }
          />
        </View>

        <View style={heroStyles.gridRow}>
          <HeroTile
            big={`${recap.daysLogged}/7`}
            label="days logged"
            sub={
              recap.streakAtEnd > 0
                ? `${recap.streakAtEnd}-day streak`
                : 'restart the streak'
            }
          />
          <HeroTile
            big={
              recap.avgCalories != null
                ? recap.avgCalories.toLocaleString()
                : '—'
            }
            label="avg kcal/day"
            color={TONE_COLOR[calTone]}
            sub={recap.calorieGoalDelta != null ? calDelta : 'set a goal'}
          />
        </View>

        {recap.proteinHitDays != null ? (
          <View style={heroStyles.statline}>
            <Text style={heroStyles.statlineText}>
              Protein on point on{' '}
              <Text style={heroStyles.statlineEmph}>
                {recap.proteinHitDays}/7
              </Text>{' '}
              days
            </Text>
          </View>
        ) : null}

        {/* Phase 2b.7 PR tile — only renders when the user broke at least
            one lifetime best this week. Slotted alongside the protein
            statline (same visual weight) so the recap reads as a single
            achievement strip rather than splitting strength + nutrition
            into separate hierarchies. */}
        {recap.prsThisWeek > 0 ? (
          <View style={heroStyles.statline}>
            <Text style={heroStyles.statlineText}>
              🏆{'  '}
              <Text style={heroStyles.statlineEmph}>
                {recap.prsThisWeek}
              </Text>{' '}
              new lifetime PR{recap.prsThisWeek === 1 ? '' : 's'} this week
            </Text>
          </View>
        ) : null}

        <View style={heroStyles.footerStrip}>
          <Text style={heroStyles.footerBrand}>Calify AI</Text>
          <Text style={heroStyles.footerTag}>fitness for India</Text>
        </View>
      </View>
    );
  },
);

function HeroTile({
  big,
  label,
  sub,
  color,
}: {
  big: string;
  label: string;
  sub?: string;
  color?: string;
}) {
  return (
    <View style={heroStyles.tile}>
      <Text style={[heroStyles.tileBig, color ? { color } : null]}>{big}</Text>
      <Text style={heroStyles.tileLabel}>{label}</Text>
      {sub ? <Text style={heroStyles.tileSub}>{sub}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------------- */
/* Styles                                                                    */
/* ------------------------------------------------------------------------- */

const bannerStyles = StyleSheet.create({
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  cardPressed: { opacity: 0.92 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a5b4fc',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  windowLabel: { fontSize: 12, color: '#cbd5e1', fontWeight: '600' },
  tilesRow: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  tileValue: { fontSize: 18, fontWeight: '800', color: '#f8fafc' },
  tileLabel: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  footerHint: { fontSize: 12, color: '#cbd5e1', flex: 1 },
  chevron: { fontSize: 22, color: '#a5b4fc', marginLeft: 8, lineHeight: 24 },
});

const heroStyles = StyleSheet.create({
  card: {
    width: 360,
    backgroundColor: '#0f172a',
    borderRadius: 24,
    padding: 24,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    fontSize: 12,
    fontWeight: '800',
    color: '#a5b4fc',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  windowLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: -4,
  },
  gridRow: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    minHeight: 96,
    justifyContent: 'flex-start',
    gap: 4,
  },
  tileBig: { fontSize: 26, fontWeight: '800', color: '#f8fafc' },
  tileLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  tileSub: { fontSize: 11, color: '#cbd5e1', marginTop: 4 },
  statline: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  statlineText: { fontSize: 13, color: '#e2e8f0' },
  statlineEmph: { fontWeight: '800', color: '#f8fafc' },
  footerStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  footerBrand: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f8fafc',
    letterSpacing: 0.4,
  },
  footerTag: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic' },
});
