/**
 * Calify AI — energy balance card (Phase 2b.5, Step 1).
 *
 * The headline card on the Home tab. Three numbers and a bar:
 *   IN    — kcal eaten today (from food_logs).
 *   OUT   — estimated kcal burned from completed workouts today.
 *   LEFT  — base goal + burn − intake. Negative on overshoot.
 *
 * Why this matters as a UX:
 *   A static "1800 / 2200 kcal" line treats every day the same. Reality is
 *   that a 45-minute strength session changes today's available headroom
 *   by ~250 kcal. Reflecting that live is the difference between "tracker"
 *   and "coach". When the user trains, they see their target widen
 *   immediately — that's the daily reason to come back.
 *
 * Tone-coding rules (see `tone` below):
 *   - good (green): under 80% of target — plenty of room.
 *   - ok   (gray):  80–105% — on track.
 *   - warn (amber): 105–120% — pushing it.
 *   - over (red):   >120% — over budget.
 *
 * Burn estimates are intentionally framed as "estimated" in the hint
 * line so users don't treat a phantom 600 kcal as license to splurge.
 */

import { StyleSheet, Text, View } from 'react-native';

interface Props {
  /** profile.daily_calorie_goal — the baseline target set during onboarding. */
  baseTargetKcal: number;
  /** Sum of today's food_log entries' calories. */
  intakeKcal: number;
  /** Estimated kcal burned today (0 if no completed workout). */
  burnKcal: number;
  /** How many workouts contributed to the burn — drives copy ("workout" vs "2 workouts"). */
  workoutCount: number;
}

const TONE = {
  good: '#10b981',
  ok: '#6b7280',
  warn: '#f59e0b',
  over: '#dc2626',
} as const;

type ToneKey = keyof typeof TONE;

function toneFor(intake: number, target: number): ToneKey {
  if (target <= 0) return 'ok';
  const ratio = intake / target;
  if (ratio > 1.2) return 'over';
  if (ratio > 1.05) return 'warn';
  if (ratio > 0.8) return 'ok';
  return 'good';
}

export function EnergyBalanceCard({
  baseTargetKcal,
  intakeKcal,
  burnKcal,
  workoutCount,
}: Props) {
  // Empty-state: no goal set yet. Match the previous card's behaviour so
  // the page doesn't shift visually for users who haven't completed
  // onboarding's goal screen for any reason.
  if (baseTargetKcal <= 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.label}>Energy balance today</Text>
        <Text style={styles.cardValue}>—</Text>
        <Text style={styles.empty}>
          Set a daily calorie goal in Profile to see your energy balance.
        </Text>
      </View>
    );
  }

  const dynamicTarget = baseTargetKcal + Math.max(0, burnKcal);
  const remaining = dynamicTarget - intakeKcal;
  const pct = Math.min(100, Math.max(0, (intakeKcal / dynamicTarget) * 100));
  const tone = toneFor(intakeKcal, dynamicTarget);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>Energy balance today</Text>
        {burnKcal > 0 && (
          <View style={styles.burnChip}>
            <Text style={styles.burnChipText}>
              +{burnKcal.toLocaleString()} kcal
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.bigNumber}>
        {intakeKcal.toLocaleString()}
        <Text style={styles.bigNumberSub}>
          {' '}/ {dynamicTarget.toLocaleString()} kcal
        </Text>
      </Text>

      <View style={styles.progressTrack}>
        <View
          style={[styles.progressFill, { width: `${pct}%`, backgroundColor: TONE[tone] }]}
        />
      </View>

      <View style={styles.statsRow}>
        <Stat label="In" value={intakeKcal.toLocaleString()} colour="#059669" />
        <Stat
          label="Out"
          value={burnKcal > 0 ? burnKcal.toLocaleString() : '—'}
          colour="#d97706"
        />
        <Stat
          label={remaining >= 0 ? 'Left' : 'Over'}
          value={Math.abs(remaining).toLocaleString()}
          colour={remaining >= 0 ? '#111827' : TONE.over}
        />
      </View>

      {burnKcal > 0 && (
        <Text style={styles.hint}>
          {workoutCount === 1 ? 'Workout' : `${workoutCount} workouts`} earned{' '}
          {burnKcal.toLocaleString()} kcal of headroom · estimated from MET tables
        </Text>
      )}
    </View>
  );
}

function Stat({
  label,
  value,
  colour,
}: {
  label: string;
  value: string;
  colour: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: colour }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '600',
  },
  burnChip: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  burnChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  bigNumber: {
    fontSize: 26,
    fontWeight: '700',
    marginTop: 6,
    color: '#111827',
  },
  bigNumberSub: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
  },
  cardValue: { fontSize: 22, fontWeight: '700', marginTop: 6, color: '#111827' },
  progressTrack: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%' },
  statsRow: {
    flexDirection: 'row',
    marginTop: 14,
    gap: 12,
  },
  stat: { flex: 1 },
  statLabel: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
  },
  hint: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 10,
    lineHeight: 15,
  },
  empty: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 6,
    lineHeight: 18,
  },
});
