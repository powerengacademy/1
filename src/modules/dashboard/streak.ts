import type { StudyDay } from '@/contracts';

/**
 * Streak calculation from `study_days` (CLAUDE.md §3 goal-gradient / ethical
 * variable reward, §5.11 gamification).
 *
 * A "study day" counts when the learner did real work that day (minutes > 0 OR
 * questions answered > 0). The current streak is the run of consecutive calendar
 * days ending today OR yesterday — yesterday still counts so the streak is not
 * "broken" simply because today is not over yet (encourage, never shame).
 *
 * Pure + deterministic: pass the reference "today" in (YYYY-MM-DD) so it is
 * testable and timezone decisions live at the caller's boundary.
 */

export interface StreakInfo {
  /** Length of the current consecutive-day run (0 if none). */
  current: number;
  /** Longest run ever recorded across the provided history. */
  longest: number;
  /** True when the learner has already studied on the reference day. */
  studiedToday: boolean;
}

/** A day "counts" toward a streak when there was measurable activity. */
function isActiveDay(d: StudyDay): boolean {
  return d.minutes > 0 || d.questionsAnswered > 0;
}

const MS_PER_DAY = 86_400_000;

/** Parse a YYYY-MM-DD date into a UTC-midnight epoch (day arithmetic, no TZ drift). */
function dayEpoch(day: string): number {
  // day is "YYYY-MM-DD"; treat as UTC midnight for stable diffs.
  return Date.parse(`${day}T00:00:00Z`);
}

/** Whole-day difference (b - a) between two YYYY-MM-DD strings. */
export function dayDiff(a: string, b: string): number {
  return Math.round((dayEpoch(b) - dayEpoch(a)) / MS_PER_DAY);
}

/**
 * Compute the current + longest streak from study-day history.
 * @param days study-day rows (any order, may include zero-activity days)
 * @param today reference day as YYYY-MM-DD
 */
export function computeStreak(days: StudyDay[], today: string): StreakInfo {
  // Unique active calendar days, ascending.
  const activeSet = new Set<string>();
  for (const d of days) {
    if (isActiveDay(d)) activeSet.add(d.day);
  }
  const active = Array.from(activeSet).sort();

  if (active.length === 0) {
    return { current: 0, longest: 0, studiedToday: false };
  }

  // Longest run of consecutive days anywhere in history.
  let longest = 1;
  let run = 1;
  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1]!;
    const curr = active[i]!;
    if (dayDiff(prev, curr) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
  }

  const studiedToday = activeSet.has(today);

  // Current streak: walk back from today (or yesterday if today isn't done yet).
  // Anchor at today if studied today, else yesterday if studied yesterday, else 0.
  let anchor: string | null = null;
  if (studiedToday) {
    anchor = today;
  } else {
    const mostRecent = active[active.length - 1]!;
    if (dayDiff(mostRecent, today) === 1) anchor = mostRecent;
  }

  let current = 0;
  if (anchor) {
    current = 1;
    let cursor = anchor;
    // Step backwards one day at a time while the previous day is active.
    for (;;) {
      const prevEpoch = dayEpoch(cursor) - MS_PER_DAY;
      const prev = new Date(prevEpoch).toISOString().slice(0, 10);
      if (activeSet.has(prev)) {
        current += 1;
        cursor = prev;
      } else {
        break;
      }
    }
  }

  return { current, longest, studiedToday };
}
