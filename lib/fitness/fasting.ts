/**
 * Calify AI — fasting / eating-window math (Phase 2b.6 Pillar 4).
 *
 * Pure functions, no I/O. Given a fasting mode and an optional eating-window
 * start-hour override, computes:
 *   - the user's current eating-window in 24h hours
 *   - whether `now` falls inside the window
 *   - human-friendly copy for the Nutrition tab banner
 *
 * Defaults match the most common fasting protocols:
 *   16_8 → 12pm-8pm  (8h eating)
 *   18_6 → 1pm-7pm   (6h eating)
 *   20_4 → 2pm-6pm   (4h eating)
 *   omad → 1pm-2pm   (1h eating)
 *
 * The user can shift the start hour via `eating_window_start_hour`; the end
 * hour is always start + window-length so we don't store both.
 *
 * Why not use a date library: this module is called from screen render
 * paths and runs every minute or so. The math is trivial, and a per-call
 * date-fns import bloats the bundle for nothing.
 */
import type { FastingMode } from '@/types/database';

/** Eating-window length per fasting protocol, in hours. */
const EATING_HOURS: Record<FastingMode, number> = {
  none: 24,
  '16_8': 8,
  '18_6': 6,
  '20_4': 4,
  omad: 1,
};

/** Default eating-window start hour per protocol (24h, 0-23). */
const DEFAULT_START_HOUR: Record<FastingMode, number> = {
  none: 0,
  '16_8': 12,
  '18_6': 13,
  '20_4': 14,
  omad: 13,
};

export type FastingStatus =
  | { kind: 'inactive' }
  | {
      kind: 'eating';
      /** Hour 0-23 the eating window started today (or yesterday if it crosses midnight). */
      windowStartHour: number;
      /** Hour 0-23 (1-24 if it crosses midnight relative to start) the eating window ends. */
      windowEndHour: number;
      /** Whole minutes remaining in the eating window. */
      minutesRemaining: number;
    }
  | {
      kind: 'fasting';
      /** Hour 0-23 the next eating window starts. */
      nextStartHour: number;
      /** Whole minutes until the next eating window opens. */
      minutesUntilNext: number;
    };

type FastingProfileLike = {
  fasting_mode: FastingMode | null;
  eating_window_start_hour: number | null;
};

/**
 * Compute the user's fasting status at a given moment. Returns 'inactive'
 * for users who haven't picked a mode or who explicitly set 'none'.
 *
 * Edge cases handled:
 *   - Eating window that crosses midnight (e.g. start=22, length=8 → 22-06).
 *   - DST transitions: we use Date hours/minutes which are local-time
 *     accurate; on a DST shift the user might see a 7h or 9h window for
 *     one day, which is acceptable given the use case.
 */
export function fastingStatus(
  profile: FastingProfileLike | null | undefined,
  now: Date = new Date(),
): FastingStatus {
  const mode = profile?.fasting_mode;
  if (!mode || mode === 'none') return { kind: 'inactive' };

  const eatingHours = EATING_HOURS[mode];
  if (eatingHours >= 24) return { kind: 'inactive' };

  const startHour =
    profile?.eating_window_start_hour ?? DEFAULT_START_HOUR[mode];
  // Sanitize the override (in case of bad data): clamp to 0-23.
  const start = Math.max(0, Math.min(23, Math.round(startHour)));

  const nowHour = now.getHours();
  const nowMin = now.getMinutes();
  const nowMinutes = nowHour * 60 + nowMin;

  // Eating-window boundaries in minutes since midnight. End may exceed 1440
  // when the window crosses midnight; we wrap the comparison below.
  const startMin = start * 60;
  const endMinRaw = startMin + eatingHours * 60;
  const crossesMidnight = endMinRaw > 24 * 60;
  // Effective end-hour for display: wrap to [0, 24).
  const endHour = (start + eatingHours) % 24;

  // Inside-window check, accounting for midnight wrap.
  const inside = (() => {
    if (!crossesMidnight) {
      return nowMinutes >= startMin && nowMinutes < endMinRaw;
    }
    // Window: [start, 24:00) ∪ [0, end).
    const wrappedEnd = endMinRaw - 24 * 60;
    return nowMinutes >= startMin || nowMinutes < wrappedEnd;
  })();

  if (inside) {
    let remaining: number;
    if (!crossesMidnight) {
      remaining = endMinRaw - nowMinutes;
    } else {
      // Either we're in the [start, 24:00) half or the [0, end) half.
      const wrappedEnd = endMinRaw - 24 * 60;
      if (nowMinutes >= startMin) {
        remaining = (24 * 60 - nowMinutes) + wrappedEnd;
      } else {
        remaining = wrappedEnd - nowMinutes;
      }
    }
    return {
      kind: 'eating',
      windowStartHour: start,
      windowEndHour: endHour,
      minutesRemaining: Math.max(0, remaining),
    };
  }

  // Fasting: next window-start in minutes from now.
  let untilNext: number;
  if (!crossesMidnight) {
    if (nowMinutes < startMin) {
      untilNext = startMin - nowMinutes;
    } else {
      // After today's window — wait until tomorrow's start.
      untilNext = 24 * 60 - nowMinutes + startMin;
    }
  } else {
    // Crosses midnight: outside means [end, start).
    const wrappedEnd = endMinRaw - 24 * 60;
    untilNext = startMin - nowMinutes;
    if (untilNext < 0) untilNext += 24 * 60;
    // Sanity: if we somehow ended up zero/negative due to an edge case
    // (nowMinutes exactly == startMin), treat as eating.
    if (untilNext === 0) untilNext = 24 * 60;
    // wrappedEnd is unused here — kept implicit by the inside check above.
    void wrappedEnd;
  }
  return {
    kind: 'fasting',
    nextStartHour: start,
    minutesUntilNext: untilNext,
  };
}

/**
 * Format an hour (0-23) as a 12h clock label like "12 PM" or "8 PM".
 * Used in the eating-window banner copy.
 */
export function formatHour12(h: number): string {
  const wrapped = ((h % 24) + 24) % 24;
  if (wrapped === 0) return '12 AM';
  if (wrapped === 12) return '12 PM';
  if (wrapped < 12) return `${wrapped} AM`;
  return `${wrapped - 12} PM`;
}

/**
 * "3h 22m" / "45m" / "1h" — compact duration label for the banner.
 * Floors to whole minutes; we never show "<1m" because the next-window
 * polling cadence is per-minute and the user can read the actual clock.
 */
export function formatDurationCompact(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m}m`;
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export const FASTING_MODE_LABEL: Record<FastingMode, string> = {
  none: 'Off',
  '16_8': '16 : 8',
  '18_6': '18 : 6',
  '20_4': '20 : 4',
  omad: 'OMAD',
};

export const FASTING_MODE_DESCRIPTION: Record<FastingMode, string> = {
  none: 'No fasting protocol — log all day',
  '16_8': '16-hour fast, 8-hour eating window',
  '18_6': '18-hour fast, 6-hour eating window',
  '20_4': '20-hour fast, 4-hour eating window',
  omad: 'One meal a day — ~23 hour fast',
};
