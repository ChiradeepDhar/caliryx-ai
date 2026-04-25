/**
 * Calify AI — progress (weight) trend analytics.
 *
 * Pure functions over a measurements array. Powers the Progress tab's
 * "Pace" card and the Progress↔Nutrition correlation card.
 *
 * Approach:
 *   1. Compute a linear-regression slope (kg/day) across the last N days
 *      of weight data. N defaults to 14 — long enough to smooth daily noise
 *      (hydration, glycogen, salt) but short enough to reflect the user's
 *      *current* trajectory, not their all-time average.
 *   2. Project that slope to estimate days-to-goal. If the slope opposes
 *      the goal (e.g. gaining while goal = lose), return `{ stalled: true }`
 *      so the UI can show intervention copy instead of a phony eta.
 *   3. Detect weight-milestone crossings (every 2 kg toward goal, first
 *      negative weigh-in under starting weight, etc.) — UI-layer concern
 *      for the milestone banner.
 *
 * All values returned in kg / days, not their display form. Formatting (e.g.
 * "May 12") happens at the component.
 */
import type { Measurement } from '@/lib/measurements';

/** A weight point at a fixed instant. */
export type WeightPoint = { at: Date; kg: number };

/**
 * Pick the weight series out of Measurement rows. Filters null weights
 * (tape-only entries) and parses `measured_at`. Oldest-first.
 */
export function toWeightPoints(
  measurements: Measurement[] | null | undefined,
): WeightPoint[] {
  if (!measurements) return [];
  const out: WeightPoint[] = [];
  for (const m of measurements) {
    if (m.weight_kg == null) continue;
    const t = new Date(m.measured_at);
    if (Number.isNaN(t.getTime())) continue;
    out.push({ at: t, kg: Number(m.weight_kg) });
  }
  // Measurements come in DESC from useMeasurements; sort ASC so regression
  // math reads left-to-right like a chart.
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  return out;
}

/**
 * Keep only points within the last `days` days from `now`. If fewer than
 * two points fall inside the window, we widen back to the most recent
 * `minPoints` points regardless of age — better to show a slightly stale
 * trend than to tell the user "no data" when they simply weighed in less
 * frequently lately.
 */
export function pointsWithinWindow(
  points: WeightPoint[],
  days: number,
  now: Date = new Date(),
  minPoints: number = 2,
): WeightPoint[] {
  const cutoff = now.getTime() - days * 86_400_000;
  const recent = points.filter((p) => p.at.getTime() >= cutoff);
  if (recent.length >= minPoints) return recent;
  // Fall back to the last `minPoints` entries, ordered oldest → newest.
  return points.slice(-Math.max(minPoints, recent.length));
}

/**
 * Ordinary-least-squares slope through (t_days, kg) pairs. Intercept is
 * computed against the earliest point for numerical stability — subtracting
 * ~1.7 trillion millisecond timestamps in the sum-of-squares otherwise
 * blows up to 30-digit floats.
 *
 * Returns kg/day. Null if fewer than two distinct x values (flat or
 * empty — slope undefined).
 */
export function weightSlopeKgPerDay(points: WeightPoint[]): number | null {
  if (points.length < 2) return null;
  const t0 = points[0].at.getTime();
  const xs = points.map((p) => (p.at.getTime() - t0) / 86_400_000);
  const ys = points.map((p) => p.kg);
  // Reject collapsed-x series (all measurements on the same day).
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  if (xMax - xMin === 0) return null;

  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }
  if (den === 0) return null;
  return num / den;
}

/**
 * Windowed slope helper — pull the recent points, run regression. Primary
 * caller from the UI.
 */
export function weightTrend(
  measurements: Measurement[] | null | undefined,
  days: number = 14,
  now: Date = new Date(),
): {
  slopeKgPerDay: number | null;
  points: WeightPoint[];
} {
  const all = toWeightPoints(measurements);
  const pts = pointsWithinWindow(all, days, now);
  return { slopeKgPerDay: weightSlopeKgPerDay(pts), points: pts };
}

/**
 * Estimated days to the user's target weight, based on the current slope.
 *
 * Result shape:
 *   - `{ kind: 'eta', days, etaAt }`: slope is aligned with goal; user
 *     will hit `targetKg` in `days` days (days ≥ 0).
 *   - `{ kind: 'already' }`: user is already at or past target.
 *   - `{ kind: 'stalled', reason }`: slope is zero or opposes goal. UI
 *     should switch to intervention copy.
 *   - `{ kind: 'unknown' }`: not enough data to compute a slope.
 *
 * Note: we DO NOT try to compute an eta when `targetKg` is unset. Showing
 * "eta: ∞" makes zero UX sense. The caller should gate this on whether
 * the profile has a target populated.
 */
export type PaceResult =
  | { kind: 'eta'; days: number; etaAt: Date }
  | { kind: 'already' }
  | { kind: 'stalled'; reason: 'flat' | 'wrong_direction' }
  | { kind: 'unknown' };

export function paceEstimate(
  latestKg: number | null | undefined,
  targetKg: number | null | undefined,
  slopeKgPerDay: number | null,
  goal: 'lose' | 'maintain' | 'gain' | null | undefined,
  now: Date = new Date(),
): PaceResult {
  if (latestKg == null || targetKg == null || goal == null) return { kind: 'unknown' };
  if (slopeKgPerDay == null) return { kind: 'unknown' };

  const toGo = targetKg - latestKg; // signed: negative means need to lose
  // Goal-aligned direction: lose → toGo negative; gain → toGo positive;
  // maintain → already-handled by `already` when within 0.3 kg, else
  // treat any movement as wrong_direction (goal is to stay put).
  if (Math.abs(toGo) < 0.3) return { kind: 'already' };

  if (goal === 'maintain') {
    // Any non-trivial slope is "wrong direction" — user wanted to hold.
    if (Math.abs(slopeKgPerDay) < 0.01) return { kind: 'stalled', reason: 'flat' };
    return { kind: 'stalled', reason: 'wrong_direction' };
  }

  // For lose/gain the slope must carry the right sign.
  const wantSign = goal === 'lose' ? -1 : 1;
  const slopeSign = Math.sign(slopeKgPerDay);
  if (slopeSign === 0) return { kind: 'stalled', reason: 'flat' };
  if (slopeSign !== wantSign) return { kind: 'stalled', reason: 'wrong_direction' };

  const days = Math.ceil(toGo / slopeKgPerDay);
  // Clamp absurd etas (>3 years) to stalled — if you're losing 10g/week, the
  // product shouldn't promise an August-2028 finish line.
  if (days < 0 || days > 1095) return { kind: 'stalled', reason: 'flat' };
  const etaAt = new Date(now.getTime() + days * 86_400_000);
  return { kind: 'eta', days, etaAt };
}

/**
 * Weight-progress milestones. Emits the list of milestones currently earned.
 * Consumer filters by dismissed-set to decide what to banner.
 *
 * We emit:
 *   - first_weigh_in: any log at all (but only if >1 day ago, so we don't
 *     high-five users for their onboarding seed on day 0).
 *   - first_kg_lost / first_kg_gained: user has moved at least 1 kg in
 *     goal direction since start.
 *   - every_2kg: every 2 kg crossed beyond the first (2, 4, 6…). Value is
 *     the cumulative-kg threshold so dismissal keys can be stable.
 *   - goal_reached: current weight is within 0.3 kg of target.
 */
export type Milestone =
  | { kind: 'first_weigh_in' }
  | { kind: 'first_kg_lost' }
  | { kind: 'first_kg_gained' }
  | { kind: 'every_2kg'; threshold: number }
  | { kind: 'goal_reached' };

export function detectWeightMilestones(params: {
  firstKg: number | null | undefined;
  firstAt: Date | null | undefined;
  latestKg: number | null | undefined;
  latestAt: Date | null | undefined;
  targetKg: number | null | undefined;
  goal: 'lose' | 'maintain' | 'gain' | null | undefined;
  now?: Date;
}): Milestone[] {
  const now = params.now ?? new Date();
  const out: Milestone[] = [];
  const { firstKg, firstAt, latestKg, latestAt, targetKg, goal } = params;

  // first_weigh_in — any log that isn't today's seed.
  if (firstAt && latestAt) {
    const ageMs = now.getTime() - firstAt.getTime();
    if (ageMs >= 86_400_000) out.push({ kind: 'first_weigh_in' });
  }

  if (firstKg != null && latestKg != null && goal != null) {
    const delta = latestKg - firstKg; // negative = lost, positive = gained
    if (goal === 'lose' && delta <= -1) out.push({ kind: 'first_kg_lost' });
    if (goal === 'gain' && delta >= 1) out.push({ kind: 'first_kg_gained' });

    // every_2kg crossings in the goal direction
    const magnitude = goal === 'lose' ? -delta : delta;
    if ((goal === 'lose' || goal === 'gain') && magnitude >= 2) {
      const highest = Math.floor(magnitude / 2) * 2;
      for (let k = 2; k <= highest; k += 2) {
        out.push({ kind: 'every_2kg', threshold: k });
      }
    }
  }

  if (latestKg != null && targetKg != null && Math.abs(latestKg - targetKg) <= 0.3) {
    out.push({ kind: 'goal_reached' });
  }

  return out;
}
