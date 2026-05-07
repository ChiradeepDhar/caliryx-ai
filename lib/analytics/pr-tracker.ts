/**
 * Calify AI — strength PR + volume tracker (Phase 2b.7).
 *
 * Pure functions over already-fetched `WorkoutSetWithExercise[]` rows. No
 * I/O, no hooks. Caller pulls history, we crunch.
 *
 * Three PR types per exercise:
 *
 *   1. weight  — heaviest weight ever logged on a single set (regardless of
 *                reps). The "raw strength" PR.
 *   2. 1rm     — best estimated 1-rep-max via Epley. Captures progress when
 *                the user does, say, 80kg × 6 → 80kg × 8 without ever
 *                touching a heavier bar.
 *   3. volume  — heaviest single-set volume (weight × reps). Captures pure
 *                workload progression (e.g. 60kg × 12 → 60kg × 15).
 *
 * Why three: lifters track all three. A "PR" on bench day might be a heavier
 * single, a higher rep count at the same weight, or a bigger working set —
 * all genuine progress, all worth a 🏆. Limiting to one type would
 * under-celebrate users who train high-rep or hypertrophy-style.
 *
 * Strength category only. Cardio/mobility/sport return zero/empty —
 * "fastest 5K" is a different concept that needs distance + duration math
 * and falls outside this module's scope.
 *
 * Set ordering: every routine here sorts by `created_at` ascending. We rely
 * on the DB's monotonic timestamp, not `set_index` (which only orders
 * within a workout, not across them).
 */
import type { WorkoutSetWithExercise } from '@/lib/workouts';

/* ------------------------------------------------------------------------- */
/* Epley 1RM                                                                 */
/* ------------------------------------------------------------------------- */

/**
 * Epley formula: 1RM ≈ weight × (1 + reps / 30).
 *
 * Returns 0 for any non-positive input — saves callers from filtering. For
 * reps === 1 the formula collapses to weight (which is already the actual
 * 1RM, no estimation), and we skip the multiplication for clarity + a tiny
 * perf win in the inner loop.
 *
 * Two-decimal rounding so display strings don't drift from each other after
 * floating-point noise. (Epley is an approximation anyway — 0.01 kg
 * precision is theatre, but consistent theatre.)
 */
export function epley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 100) / 100;
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

/* ------------------------------------------------------------------------- */
/* PR record + per-set predicate                                             */
/* ------------------------------------------------------------------------- */

export type PRType = 'weight' | '1rm' | 'volume';

/**
 * Running maximums for a single exercise. Mutated in-place as we walk the
 * sorted set list — keeps the inner loop allocation-free.
 */
type RunningMax = { weight: number; oneRM: number; volume: number };

/**
 * Test whether a single strength set sets a new PR (in any of the 3 types)
 * vs. the running max. Returns the type(s) it broke — `[]` if it didn't.
 *
 * The `prior` arg is mutated outside this function, after the predicate
 * decides what counts. Keeping mutation external means this function is
 * referentially transparent (pure given identical inputs).
 */
export function setPRTypes(
  set: { weight_kg: number | null; reps: number | null },
  prior: RunningMax | undefined,
): PRType[] {
  const w = set.weight_kg ?? 0;
  const r = set.reps ?? 0;
  if (w <= 0 || r <= 0) return [];
  const oneRM = epley1RM(w, r);
  const vol = w * r;
  const types: PRType[] = [];
  if (!prior || w > prior.weight) types.push('weight');
  if (!prior || oneRM > prior.oneRM) types.push('1rm');
  if (!prior || vol > prior.volume) types.push('volume');
  return types;
}

/* ------------------------------------------------------------------------- */
/* Sorting helper                                                            */
/* ------------------------------------------------------------------------- */

/**
 * Strength sets sorted by `created_at` ascending. Drops non-strength
 * categories (cardio/mobility/sport) — those don't carry weight × reps in
 * a way the PR types are defined for.
 */
function strengthSetsChrono(
  sets: WorkoutSetWithExercise[],
): WorkoutSetWithExercise[] {
  return sets
    .filter((s) => s.exercise?.category === 'strength')
    .filter((s) => (s.weight_kg ?? 0) > 0 && (s.reps ?? 0) > 0)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
}

/* ------------------------------------------------------------------------- */
/* Best-ever per exercise                                                    */
/* ------------------------------------------------------------------------- */

/**
 * The lifetime PR summary for a single exercise. Powers the "Personal
 * records" section on the Progress tab and the per-exercise PR signal on
 * the details screen.
 */
export type LiftPRSummary = {
  exerciseId: string;
  exerciseName: string;
  /** Heaviest weight ever lifted on a single set. */
  bestWeightKg: number;
  /** Reps performed at `bestWeightKg`. If multiple sets tied at the same
   *  weight, this is the highest rep count among them. */
  bestWeightReps: number;
  /** Best Epley 1RM across all (weight, reps) pairs. */
  est1RM: number;
  /** Best single-set volume = weight × reps. */
  bestVolumeKg: number;
  /** ISO timestamp of the set that produced the best 1RM (most recent if a
   *  tie). The 1RM PR is the most meaningful "I PR'd today" signal so it
   *  anchors the achievedAt + workoutId fields. */
  achievedAt: string;
  /** Workout id that produced the best 1RM. */
  workoutId: string;
  /** Set id that produced the best 1RM. Used for badge anchoring. */
  setId: string;
  /** How many strength sets total exist for this exercise. */
  totalSets: number;
};

/**
 * Build a Map<exerciseId, LiftPRSummary> from the user's full strength
 * history. Single linear pass, allocates O(distinct exercises) extra memory.
 *
 * Tie-breaking on `bestWeightReps`: when two sets share `bestWeightKg`, the
 * one with more reps wins (the "harder" instance of that weight). Equal-rep
 * ties hold the first-seen value — irrelevant in practice.
 */
export function bestEverByExercise(
  sets: WorkoutSetWithExercise[],
): Map<string, LiftPRSummary> {
  const out = new Map<string, LiftPRSummary>();
  const sorted = strengthSetsChrono(sets);
  for (const s of sorted) {
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const oneRM = epley1RM(w, r);
    const vol = w * r;

    const cur = out.get(s.exercise_id);
    if (!cur) {
      out.set(s.exercise_id, {
        exerciseId: s.exercise_id,
        exerciseName: s.exercise.name,
        bestWeightKg: w,
        bestWeightReps: r,
        est1RM: oneRM,
        bestVolumeKg: vol,
        achievedAt: s.created_at,
        workoutId: s.workout_id,
        setId: s.id,
        totalSets: 1,
      });
      continue;
    }

    cur.totalSets += 1;
    if (w > cur.bestWeightKg || (w === cur.bestWeightKg && r > cur.bestWeightReps)) {
      cur.bestWeightKg = w;
      cur.bestWeightReps = r;
    }
    if (vol > cur.bestVolumeKg) {
      cur.bestVolumeKg = vol;
    }
    // 1RM is the anchor for `achievedAt` because it's the synthetic metric
    // that combines both weight and reps — and therefore the most useful
    // single "did I PR today?" signal. Tie favours the most recent attempt
    // so the timeline stays current.
    if (oneRM >= cur.est1RM) {
      cur.est1RM = oneRM;
      cur.achievedAt = s.created_at;
      cur.workoutId = s.workout_id;
      cur.setId = s.id;
    }
  }
  return out;
}

/* ------------------------------------------------------------------------- */
/* PR badge predicate (per-set)                                              */
/* ------------------------------------------------------------------------- */

/**
 * Set IDs that broke at least one PR at the moment they were logged.
 *
 * Used by the workout-details screen to mark set rows with 🏆. The walk is
 * single-pass over the entire history so a set in workout W gets a badge
 * iff it broke a running max that included every prior workout AND every
 * earlier set within W itself.
 */
export function prSetIds(sets: WorkoutSetWithExercise[]): Set<string> {
  const out = new Set<string>();
  const max = new Map<string, RunningMax>();
  for (const s of strengthSetsChrono(sets)) {
    const types = setPRTypes(s, max.get(s.exercise_id));
    if (types.length > 0) out.add(s.id);
    // Update running max regardless — even if it didn't beat all 3 types,
    // it might have beaten one of them and we need that for future sets.
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const cur = max.get(s.exercise_id) ?? { weight: 0, oneRM: 0, volume: 0 };
    cur.weight = Math.max(cur.weight, w);
    cur.oneRM = Math.max(cur.oneRM, epley1RM(w, r));
    cur.volume = Math.max(cur.volume, w * r);
    max.set(s.exercise_id, cur);
  }
  return out;
}

/* ------------------------------------------------------------------------- */
/* Detect new PRs in a single workout                                        */
/* ------------------------------------------------------------------------- */

/**
 * One PR achievement, suitable for the celebration Alert at session-end.
 */
export type PRRecord = {
  exerciseId: string;
  exerciseName: string;
  type: PRType;
  /** Prior best, or null if this is the user's first ever set for the
   *  exercise (first-ever → counts as a PR by definition). */
  oldValue: number | null;
  newValue: number;
  /** Set id in the current workout that produced the new best. */
  setId: string;
  /** Reps at the PR set — useful for "85 kg × 5" copy. */
  reps: number;
  /** Weight at the PR set. */
  weightKg: number;
};

/**
 * Compare a single workout's strength sets against everything before it,
 * return the PRs that were broken — at most one per (exerciseId × type).
 *
 * Caller passes `priorSets` (everything before the workout) and
 * `currentSets` (the workout itself). We DON'T expect the caller to filter
 * by workout id — `priorSets ∩ currentSets = ∅` is the contract, and any
 * overlap will produce double-counting.
 *
 * Multiple PR-breaking sets in the same workout collapse to one record per
 * type — the LAST (best) set wins. So a session that goes 80 → 82.5 → 85
 * reports "weight PR: 85 kg" not three separate records.
 */
export function detectNewPRs(args: {
  priorSets: WorkoutSetWithExercise[];
  currentSets: WorkoutSetWithExercise[];
}): PRRecord[] {
  // Build prior maxes per exercise.
  const priorMax = new Map<string, RunningMax>();
  for (const s of strengthSetsChrono(args.priorSets)) {
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const cur = priorMax.get(s.exercise_id) ?? { weight: 0, oneRM: 0, volume: 0 };
    cur.weight = Math.max(cur.weight, w);
    cur.oneRM = Math.max(cur.oneRM, epley1RM(w, r));
    cur.volume = Math.max(cur.volume, w * r);
    priorMax.set(s.exercise_id, cur);
  }

  // Walk current workout's strength sets, track the best PR per
  // (exerciseId × type). Later sets override earlier ones because a heavier
  // PR supersedes a lesser PR on the same axis.
  const records = new Map<string, PRRecord>();
  for (const s of strengthSetsChrono(args.currentSets)) {
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const oneRM = epley1RM(w, r);
    const vol = w * r;
    const prior = priorMax.get(s.exercise_id);
    const isFirstEver = !prior;

    const candidates: { type: PRType; oldVal: number; newVal: number }[] = [];
    if (isFirstEver || w > (prior?.weight ?? 0)) {
      candidates.push({ type: 'weight', oldVal: prior?.weight ?? 0, newVal: w });
    }
    if (isFirstEver || oneRM > (prior?.oneRM ?? 0)) {
      candidates.push({ type: '1rm', oldVal: prior?.oneRM ?? 0, newVal: oneRM });
    }
    if (isFirstEver || vol > (prior?.volume ?? 0)) {
      candidates.push({ type: 'volume', oldVal: prior?.volume ?? 0, newVal: vol });
    }

    for (const c of candidates) {
      const key = `${s.exercise_id}:${c.type}`;
      const existing = records.get(key);
      if (existing && existing.newValue >= c.newVal) continue;
      records.set(key, {
        exerciseId: s.exercise_id,
        exerciseName: s.exercise.name,
        type: c.type,
        oldValue: isFirstEver ? null : c.oldVal,
        newValue: c.newVal,
        setId: s.id,
        reps: r,
        weightKg: w,
      });
    }
  }

  // Sort: by exercise name (stable display), then weight > 1rm > volume
  // (most striking type first per exercise).
  const TYPE_RANK: Record<PRType, number> = { weight: 3, '1rm': 2, volume: 1 };
  return [...records.values()].sort((a, b) => {
    const byName = a.exerciseName.localeCompare(b.exerciseName);
    if (byName !== 0) return byName;
    return TYPE_RANK[b.type] - TYPE_RANK[a.type];
  });
}

/**
 * Format a PR record as a single line for the celebration Alert / shelf.
 * Examples:
 *   "Bench Press — new PR: 85 kg × 3 (was 82.5 kg)"
 *   "Squat — first time logged: 100 kg × 5"
 *   "Deadlift — new 1RM: 142.5 kg (est., was 138 kg)"
 *   "Row — new volume PR: 720 kg (60 kg × 12, was 660)"
 */
export function formatPRLine(pr: PRRecord): string {
  const fmt = (n: number) => {
    const rounded = Math.round(n * 100) / 100;
    return rounded % 1 === 0 ? `${rounded}` : `${rounded.toFixed(2)}`;
  };
  if (pr.type === 'weight') {
    if (pr.oldValue == null) {
      return `${pr.exerciseName} — first time logged: ${fmt(pr.weightKg)} kg × ${pr.reps}`;
    }
    return `${pr.exerciseName} — new PR: ${fmt(pr.weightKg)} kg × ${pr.reps} (was ${fmt(pr.oldValue)} kg)`;
  }
  if (pr.type === '1rm') {
    if (pr.oldValue == null) {
      return `${pr.exerciseName} — est. 1RM: ${fmt(pr.newValue)} kg`;
    }
    return `${pr.exerciseName} — new 1RM: ${fmt(pr.newValue)} kg (est., was ${fmt(pr.oldValue)} kg)`;
  }
  if (pr.oldValue == null) {
    return `${pr.exerciseName} — volume: ${fmt(pr.newValue)} kg (${fmt(pr.weightKg)} × ${pr.reps})`;
  }
  return `${pr.exerciseName} — new volume PR: ${fmt(pr.newValue)} kg (${fmt(pr.weightKg)} × ${pr.reps}, was ${fmt(pr.oldValue)})`;
}

/* ------------------------------------------------------------------------- */
/* Volume helpers                                                            */
/* ------------------------------------------------------------------------- */

/**
 * Total strength volume across an entire workout. Cardio / mobility sets
 * contribute 0 (they don't have a meaningful weight × reps interpretation).
 */
export function volumeForWorkout(sets: WorkoutSetWithExercise[]): number {
  let total = 0;
  for (const s of sets) {
    if (s.exercise?.category !== 'strength') continue;
    const w = s.weight_kg ?? 0;
    const r = s.reps ?? 0;
    if (w > 0 && r > 0) total += w * r;
  }
  return Math.round(total * 100) / 100;
}

/**
 * Volume across one exercise within a single workout.
 */
export function volumeForExerciseInWorkout(
  sets: WorkoutSetWithExercise[],
  exerciseId: string,
): number {
  let total = 0;
  for (const s of sets) {
    if (s.exercise_id !== exerciseId) continue;
    if (s.exercise?.category !== 'strength') continue;
    const w = s.weight_kg ?? 0;
    const r = s.reps ?? 0;
    if (w > 0 && r > 0) total += w * r;
  }
  return Math.round(total * 100) / 100;
}

/* ------------------------------------------------------------------------- */
/* Weekly PR count                                                           */
/* ------------------------------------------------------------------------- */

/**
 * Count distinct PR-breaking sets within a window. Each set that hits at
 * least one PR type at the moment it was logged counts once, regardless of
 * how many of the 3 types it broke.
 *
 * Walks the FULL history (not just the window) because a set's PR status
 * depends on everything before it. Then counts only the in-window subset.
 */
export function weeklyPRCount(
  sets: WorkoutSetWithExercise[],
  windowStart: Date,
  windowEnd: Date,
): number {
  const startMs = windowStart.getTime();
  const endMs = windowEnd.getTime();
  let count = 0;
  const max = new Map<string, RunningMax>();
  for (const s of strengthSetsChrono(sets)) {
    const t = new Date(s.created_at).getTime();
    const types = setPRTypes(s, max.get(s.exercise_id));
    if (types.length > 0 && t >= startMs && t <= endMs) {
      count += 1;
    }
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const cur = max.get(s.exercise_id) ?? { weight: 0, oneRM: 0, volume: 0 };
    cur.weight = Math.max(cur.weight, w);
    cur.oneRM = Math.max(cur.oneRM, epley1RM(w, r));
    cur.volume = Math.max(cur.volume, w * r);
    max.set(s.exercise_id, cur);
  }
  return count;
}

/* ------------------------------------------------------------------------- */
/* Lift plateau (R4 input)                                                   */
/* ------------------------------------------------------------------------- */

/**
 * The most-stalled strength lift: the exercise whose last 1RM PR is
 * furthest in the past, provided that gap exceeds `staleDaysThreshold` AND
 * the user has logged the lift at least 3 times (so we're not nagging about
 * a one-time movement). Returns null when no lift has stalled long enough.
 *
 * Used by the deterministic insights engine (R4) to surface a "deload week
 * might help" prompt. We only consider 1RM (not weight or volume) because:
 *  - 1RM combines both axes — a stalled 1RM means the user is genuinely not
 *    progressing.
 *  - "You haven't PR'd weight in 6 weeks" might be true while volume is
 *    still climbing — false alarm.
 */
export function liftPlateau(
  sets: WorkoutSetWithExercise[],
  now: Date = new Date(),
  staleDaysThreshold = 42,
): { exerciseName: string; daysSinceLastPR: number } | null {
  const summaries = bestEverByExercise(sets);
  let worst: { name: string; days: number } | null = null;
  const nowMs = now.getTime();
  for (const summary of summaries.values()) {
    if (summary.totalSets < 3) continue;
    const days = Math.floor(
      (nowMs - new Date(summary.achievedAt).getTime()) / 86_400_000,
    );
    if (days < staleDaysThreshold) continue;
    if (!worst || days > worst.days) {
      worst = { name: summary.exerciseName, days };
    }
  }
  return worst ? { exerciseName: worst.name, daysSinceLastPR: worst.days } : null;
}

/* ------------------------------------------------------------------------- */
/* Volume regression (R5 input — Phase 2b.11)                                */
/* ------------------------------------------------------------------------- */

/**
 * The most-regressed strength lift: an exercise whose recent 4-session
 * average volume has dropped > the threshold (default 25%) vs. the 4
 * sessions immediately before. Returns null when no lift qualifies.
 *
 * Used by the deterministic insights engine (R5) to surface a "overreach
 * vs. planned deload?" prompt — wordy enough to acknowledge that the user
 * may have intended the drop, neutral enough not to scold a one-off easy
 * day. The visual cue already exists at the per-lift level (Phase 2b.10
 * "off peak" annotation on workout details); this rule pulls the same
 * signal up to the Progress tab so the user sees it without drilling in.
 *
 * Why "trailing 4 vs. prior 4" not "trailing 21d vs. prior 21d":
 *   Lift cadence varies wildly between users (1×/week vs. 4×/week). Time-
 *   boxed comparisons would over-fire on infrequent lifters and under-
 *   fire on frequent ones. Session-count windows are scale-invariant.
 *
 * Why min 8 sessions: lifts the user just started have wild early-
 * adoption variance — three good benchmark sessions then a fourth that
 * was "I'll just do triples today" looks like a 30% drop but isn't a
 * regression in any meaningful sense. 8 sessions ≈ 2 months of weekly
 * frequency and gives a stable baseline.
 *
 * Tie-break: when multiple lifts regress, return the one with the LARGEST
 * relative drop. The user is more interested in "what's slipping fastest"
 * than "what slipped longest ago".
 */
export function volumeRegression(
  sets: WorkoutSetWithExercise[],
  options: {
    minSessions?: number;
    /** Drop threshold (0–1). 0.25 means "trailing 4 avg < 75% of prior 4". */
    dropThreshold?: number;
  } = {},
): {
  exerciseName: string;
  recentAvgKg: number;
  priorAvgKg: number;
  /** Fractional drop, e.g. 0.32 means "down 32%". */
  dropPct: number;
} | null {
  const minSessions = options.minSessions ?? 8;
  const threshold = options.dropThreshold ?? 0.25;

  // Group strength sets per exercise, then build per-workout volume
  // trajectories. We reuse the existing chronological + per-workout
  // aggregation rather than duplicating the walk.
  const byExercise = new Map<string, { name: string; setIds: WorkoutSetWithExercise[] }>();
  for (const s of strengthSetsChrono(sets)) {
    let group = byExercise.get(s.exercise_id);
    if (!group) {
      group = { name: s.exercise.name, setIds: [] };
      byExercise.set(s.exercise_id, group);
    }
    group.setIds.push(s);
  }

  let worst: {
    exerciseName: string;
    recentAvgKg: number;
    priorAvgKg: number;
    dropPct: number;
  } | null = null;

  for (const [exerciseId, group] of byExercise) {
    const trajectory = volumeHistoryPerWorkout(group.setIds, exerciseId);
    if (trajectory.length < minSessions) continue;

    // Trailing 4 sessions vs. the 4 sessions immediately before.
    const lastFour = trajectory.slice(-4);
    const priorFour = trajectory.slice(-8, -4);
    if (lastFour.length < 4 || priorFour.length < 4) continue;

    const recentAvg =
      lastFour.reduce((sum, p) => sum + p.totalVolumeKg, 0) / lastFour.length;
    const priorAvg =
      priorFour.reduce((sum, p) => sum + p.totalVolumeKg, 0) / priorFour.length;
    if (priorAvg <= 0) continue; // defensive: avoid /0 if all four prior were 0

    const drop = 1 - recentAvg / priorAvg;
    if (drop < threshold) continue;

    if (!worst || drop > worst.dropPct) {
      worst = {
        exerciseName: group.name,
        recentAvgKg: Math.round(recentAvg * 10) / 10,
        priorAvgKg: Math.round(priorAvg * 10) / 10,
        dropPct: drop,
      };
    }
  }

  return worst;
}

/* ------------------------------------------------------------------------- */
/* Per-exercise trajectory (Phase 2b.8 sparkline)                            */
/* ------------------------------------------------------------------------- */

/**
 * One data point per workout containing this exercise: the BEST set's est.
 * 1RM. Powers the inline sparkline under each strength exercise section in
 * the workout-details screen, and any future per-lift detail view.
 *
 * Why one point per workout (not per set): a typical session has 3–5 sets
 * of the same lift. Plotting all of them produces a noisy spike pattern
 * dominated by warm-ups vs. working sets. The session's *peak* est. 1RM is
 * the meaningful "what did you do today" signal — that's what trends.
 *
 * Why est. 1RM (not weight or volume): same reasoning as `bestEverByExercise`
 * — 1RM combines both axes (a heavier rep PR shows as progression even
 * without a heavier weight on the bar). And it's what the PR badges + the
 * Personal Records section already key on, so the sparkline lines up
 * visually with the headline number.
 *
 * Returns an empty array when the user has fewer than 2 sessions of the
 * lift. The caller hides the sparkline in that case (one dot is not a
 * trajectory, it's a snapshot).
 */
export type LiftTrajectoryPoint = {
  /** ISO timestamp of the BEST set in this workout (used for the bubble). */
  at: string;
  /** Estimated 1RM (Epley) of the BEST set in the workout. */
  est1RM: number;
  /** The actual heaviest set's weight × reps, for tooltip / debug. */
  weightKg: number;
  reps: number;
  /** Workout id of the session — useful when the caller wants to deep-link. */
  workoutId: string;
};

export function liftHistoryPerWorkout(
  sets: WorkoutSetWithExercise[],
  exerciseId: string,
): LiftTrajectoryPoint[] {
  // First, collapse to the single best (highest 1RM) set per workout for
  // this exercise. We use a Map keyed by workout_id so workouts retain
  // their natural order when we iterate the sorted set list.
  const byWorkout = new Map<string, LiftTrajectoryPoint>();
  for (const s of strengthSetsChrono(sets)) {
    if (s.exercise_id !== exerciseId) continue;
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const oneRM = epley1RM(w, r);
    const cur = byWorkout.get(s.workout_id);
    if (!cur || oneRM > cur.est1RM) {
      byWorkout.set(s.workout_id, {
        at: s.created_at,
        est1RM: oneRM,
        weightKg: w,
        reps: r,
        workoutId: s.workout_id,
      });
    }
  }
  // Sort by timestamp ascending — the Map's insertion order matches the
  // chronological set list for *first occurrence* of each workout, but a
  // later set in an earlier workout could replace the entry mid-walk and
  // leave the Map order out of sync with the actual session timeline.
  return [...byWorkout.values()].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
}

/**
 * One data point per workout containing this exercise: TOTAL volume
 * (sum of weight × reps across all sets of the lift in that session).
 *
 * Why a sum, not a max (mirroring the 1RM helper above):
 *   Volume is a workload metric. A session with 5 sets of 80 kg × 8 (3200
 *   kg total) reflects more genuine work than a session with 1 PR set of
 *   85 kg × 5 (425 kg). Plotting only the best set would invert that
 *   relationship and reward power-singles over high-volume hypertrophy
 *   work.
 *
 * Why per-workout (mirroring the 1RM helper):
 *   The Phase 2b.8 sparkline plots one point per session for visual
 *   coherence. A volume sparkline plotted per-set would show the
 *   warmup-to-working-set ramp inside each session — interesting but
 *   noisy at a trend level.
 *
 * Returns empty when the user has fewer than 2 sessions of the lift.
 * Caller hides the sparkline in that case (same rule as 1RM trajectory).
 */
export type VolumeTrajectoryPoint = {
  /** ISO timestamp of the LAST set of the workout (when the session
   *  effectively concluded its volume contribution). Sparkline bubble
   *  shows this date. */
  at: string;
  /** Total kg-reps across all sets of the lift in this session. */
  totalVolumeKg: number;
  /** How many sets of this lift were in the session — useful tooltip. */
  setCount: number;
  /** Workout id — useful when the caller wants to deep-link. */
  workoutId: string;
};

export function volumeHistoryPerWorkout(
  sets: WorkoutSetWithExercise[],
  exerciseId: string,
): VolumeTrajectoryPoint[] {
  // Walk strength sets in chronological order; aggregate volume per
  // workout. Map preserves first-seen order; we sort by `at` at the end
  // because the LAST set's timestamp anchors the workout's data point and
  // those timestamps are written in-place during the walk.
  const byWorkout = new Map<string, VolumeTrajectoryPoint>();
  for (const s of strengthSetsChrono(sets)) {
    if (s.exercise_id !== exerciseId) continue;
    const w = s.weight_kg as number;
    const r = s.reps as number;
    const setVol = w * r;
    const cur = byWorkout.get(s.workout_id);
    if (!cur) {
      byWorkout.set(s.workout_id, {
        at: s.created_at,
        totalVolumeKg: setVol,
        setCount: 1,
        workoutId: s.workout_id,
      });
    } else {
      cur.totalVolumeKg += setVol;
      cur.setCount += 1;
      // Bump `at` to the latest set in the workout so the sparkline
      // bubble shows when the session actually concluded for this lift.
      if (new Date(s.created_at).getTime() > new Date(cur.at).getTime()) {
        cur.at = s.created_at;
      }
    }
  }
  // Round once at the end so display-formatters don't drift.
  for (const p of byWorkout.values()) {
    p.totalVolumeKg = Math.round(p.totalVolumeKg * 100) / 100;
  }
  return [...byWorkout.values()].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
}

/* ------------------------------------------------------------------------- */
/* Top-N for the Progress-tab Personal Records section                       */
/* ------------------------------------------------------------------------- */

/**
 * Sort summaries for display: most-recent PR first. Ties (rare in practice)
 * fall back to highest est1RM so the heavier lift bubbles up. Limit to the
 * caller-specified count.
 *
 * Why "most recent" as the primary key: PRs stale fast — a 6-month-old
 * deadlift PR matters less day-to-day than a fresh squat PR. The display
 * is "what should I be proud of right now", not a leaderboard.
 */
export function topRecentPRs(
  summaries: Map<string, LiftPRSummary>,
  limit = 5,
): LiftPRSummary[] {
  return [...summaries.values()]
    .sort((a, b) => {
      const tA = new Date(a.achievedAt).getTime();
      const tB = new Date(b.achievedAt).getTime();
      if (tB !== tA) return tB - tA;
      return b.est1RM - a.est1RM;
    })
    .slice(0, limit);
}
