/**
 * Calify AI — logging-streak analytics.
 *
 * A "streak" is the count of consecutive calendar days (device-local tz) on
 * which the user logged at least one food. Streaks are the single strongest
 * retention primitive we have: the sunk-cost of a 14-day run is a stronger
 * push-back than any macro goal. We surface the number prominently on three
 * tabs and celebrate threshold crossings (7 / 30 / 90) via the milestone
 * banner.
 *
 * Design rules:
 *   - Pure functions over an already-fetched log array. Zero I/O. Every hook
 *     that needs a streak passes `useFoodLogsRange(14)` down to these
 *     functions. Keeping the compute pure makes it trivially unit-testable
 *     and reusable.
 *   - Day grouping uses the device's local timezone via the `log_date`
 *     column (which we write as YYYY-MM-DD local-time in `todayIso`). This
 *     matches the user's mental model: "did I log something *today*" means
 *     "in my local today," never UTC.
 *   - The current streak only counts if yesterday or today was logged. If
 *     the user missed yesterday AND today, the streak has ended — we don't
 *     hide that fact behind a grace period because the whole point is the
 *     honesty of the number.
 *   - `streakAtRisk` returns true exactly once per run: when today has no
 *     log AND the current streak is ≥ 2 (so we don't nag a Day-1 user).
 *
 * NOTE: the caller is responsible for passing in a range that's long enough
 * to see the bottom of the streak. 14 days is enough for 99th-percentile
 * use; we clamp the streak at `logs.length / 2` conceptually (we just stop
 * counting when we run out of rows — the answer is never wrong, just
 * potentially truncated. Any user on a 30-day streak is already our power
 * user and we can afford to fetch a longer window for them later).
 */
import type { FoodLog } from '@/lib/foods';

/** YYYY-MM-DD for a Date object in the device's local timezone. */
function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Subtract N days from a date, returning a new Date. */
function minusDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() - n);
  return out;
}

/**
 * Build the set of distinct YYYY-MM-DD log dates present in the supplied
 * logs. O(n) single pass. Duplicates (user logs 3 foods same day) collapse
 * to one set entry.
 */
function loggedDaysSet(logs: Pick<FoodLog, 'log_date'>[]): Set<string> {
  const s = new Set<string>();
  for (const l of logs) s.add(l.log_date);
  return s;
}

/**
 * Current consecutive-day logging streak, anchored to `now` (default: real
 * clock). Walks backward from today until it hits a gap.
 *
 * Examples (with days = set of log_date values):
 *   today logged, yesterday logged, 2d ago logged → 3
 *   today missing, yesterday logged, 2d ago logged → 2 (grace: yesterday still counts)
 *   today missing, yesterday missing → 0 (streak broken)
 */
export function loggingStreak(
  logs: Pick<FoodLog, 'log_date'>[],
  now: Date = new Date(),
): number {
  const days = loggedDaysSet(logs);
  const today = localDayKey(now);
  const yesterday = localDayKey(minusDays(now, 1));

  // A streak only "counts" if today or yesterday was logged. Otherwise the
  // chain is broken — we don't paper over missed days.
  const hasToday = days.has(today);
  const hasYesterday = days.has(yesterday);
  if (!hasToday && !hasYesterday) return 0;

  // Start counting from today if logged, else from yesterday (grace).
  let cursor = hasToday ? now : minusDays(now, 1);
  let count = 0;
  // Hard cap: 365 days. Stops a pathological infinite loop if days had
  // a key format mismatch, and nobody has a >1-year uninterrupted log history
  // we can see from our 14-day fetch anyway.
  for (let i = 0; i < 365; i++) {
    if (!days.has(localDayKey(cursor))) break;
    count++;
    cursor = minusDays(cursor, 1);
  }
  return count;
}

/**
 * Longest streak visible in the supplied window. Used for "personal best"
 * context on the streak popover ("Current: 5 · Best: 12").
 *
 * Not global — it only sees what's in `logs`. If we later add a
 * `longest_streak` cached column on profiles, we'll prefer that. For now a
 * 14-day window is enough for the in-product celebration to feel accurate.
 */
export function bestStreak(logs: Pick<FoodLog, 'log_date'>[]): number {
  const days = Array.from(loggedDaysSet(logs)).sort();
  if (days.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    // Two ISO date strings are consecutive iff parsing both as UTC midnight
    // gives a diff of exactly 86_400_000 ms. We use UTC midnight (not local)
    // here purely because the strings are in YYYY-MM-DD format — DST shifts
    // don't affect whole-day arithmetic between two local-midnight anchors.
    const prev = Date.parse(`${days[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${days[i]}T00:00:00Z`);
    if (curr - prev === 86_400_000) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

/**
 * True iff we should nudge the user to log something today to protect their
 * streak. Triggers only when:
 *   - they have an active streak of ≥ 2 (don't harass a Day-1 user), AND
 *   - today has no log yet (their streak is currently at risk).
 *
 * A UI layer over the top surfaces this as a soft prompt ("🔥 4-day streak
 * — log something today to keep it going"). We intentionally DON'T push-
 * notify based on this yet; that's a separate session once expo-notifications
 * is wired.
 */
export function streakAtRisk(
  logs: Pick<FoodLog, 'log_date'>[],
  now: Date = new Date(),
): boolean {
  const days = loggedDaysSet(logs);
  if (days.has(localDayKey(now))) return false;
  return loggingStreak(logs, now) >= 2;
}

/**
 * Named thresholds we celebrate. Ordered; consumers compare the current
 * streak to the list and trigger a milestone banner at the first crossing
 * they haven't yet dismissed.
 */
export const STREAK_MILESTONES = [7, 30, 90, 180, 365] as const;
export type StreakMilestone = (typeof STREAK_MILESTONES)[number];

/** Returns the highest milestone the user has reached, or null. */
export function reachedStreakMilestone(streak: number): StreakMilestone | null {
  let hit: StreakMilestone | null = null;
  for (const m of STREAK_MILESTONES) {
    if (streak >= m) hit = m;
  }
  return hit;
}
