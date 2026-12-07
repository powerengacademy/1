/**
 * @module coach/ladder
 * The review schedule (founder direction 2026-12-07: simple and predictable).
 *
 * Each topic sits on a rung of a ladder of gaps: 1 → 3 → 7 → 14 → 30 → 60 → 120 days.
 *
 *   first time, right or wrong   → recall tomorrow. Reading a lesson and answering a minute
 *                                  later is short-term memory, never proof it will last.
 *   wrong, any time               → back to the bottom: tomorrow (and again later in the session)
 *   right, after the gap          → up one rung
 *   right, but hesitant           → same rung again (slow for YOU, or you checked the lesson)
 *   right, well before the gap    → no change: an early review doesn't earn a longer gap
 *
 * Speed never skips a rung. Days are calendar days in the learner's zone, so "tomorrow" means
 * tomorrow's session, whatever time of day the answer was given.
 *
 * The rung is also the memory model: the gap is the time at which recall is expected to fall
 * to 90% (the FSRS forgetting curve's shape), which the retention score reads, calibrated to
 * the learner's own record of spaced recalls (see coach-app/model.ts retention()).
 */
import { DAY_MS } from './fsrs';

export const STEPS = [1, 3, 7, 14, 30, 60, 120] as const;
export const TOP = STEPS.length - 1;
/** A right answer moves up once at least this share of the gap has passed. */
export const EARLY_SHARE = 0.6;

export type DayOf = (t: number) => number;
/** Calendar day number in UTC. The app passes the learner's local day instead. */
export const utcDay: DayOf = (t) => Math.floor(t / DAY_MS);

export const gapDays = (step: number): number => STEPS[Math.max(0, Math.min(TOP, step))]!;

/** Smallest calendar-day gap after which a right answer moves up from this rung. */
export const minGap = (step: number): number => Math.max(1, Math.ceil(EARLY_SHARE * gapDays(step)));

export type Move = 'start' | 'up' | 'hold' | 'down' | 'early';

export interface Rung {
  step: number;
  /** Epoch ms of the answer that set the current gap. */
  last: number;
  /** Calendar day (DayOf) the next recall is due. */
  dueDay: number;
}

/** One answer on a topic: where it goes on the ladder. Pure. */
export function climb(prev: Rung | null, correct: boolean, hesitant: boolean, at: number, dayOf: DayOf): { rung: Rung; move: Move } {
  const today = dayOf(at);
  const set = (step: number, move: Move) => ({ rung: { step, last: at, dueDay: today + gapDays(step) }, move });
  if (!prev) return set(0, 'start');
  if (!correct) return set(0, 'down');
  if (today - dayOf(prev.last) < minGap(prev.step)) return { rung: prev, move: 'early' };
  if (hesitant) return set(prev.step, 'hold');
  return set(Math.min(TOP, prev.step + 1), 'up');
}

/* ------------------------------------------------------------ hesitation */

/**
 * Personal pace: a running average of log(answer time / the question's expected time) over
 * right answers. Some people read fast, some slowly; "hesitant" is judged against YOUR pace,
 * not a fixed clock, so a careful reader isn't marked unsure on every answer.
 */
export interface Pace { n: number; mean: number }
export const PACE_PRIOR: Pace = { n: 5, mean: Math.log(0.8) };
/** Hesitant: this many times slower than your usual pace on a right answer... */
export const HESITANT_FACTOR = 1.8;
/** ...and slower than this share of the expected time (very fast people still have room). */
export const HESITANT_FLOOR = 0.6;
/** Beyond this multiple of the expected time the time carries no signal (walked away). */
export const IDLE_RATIO = 8;
const PACE_WINDOW = 30;

export function timeRatio(ms: number, expectedSeconds: number): number {
  return ms / 1000 / Math.max(5, expectedSeconds);
}

export function isHesitant(pace: Pace | undefined, ms: number, expectedSeconds: number): boolean {
  const r = timeRatio(ms, expectedSeconds);
  if (r >= IDLE_RATIO) return false;
  const usual = Math.exp((pace ?? PACE_PRIOR).mean);
  return r > Math.max(HESITANT_FLOOR, usual * HESITANT_FACTOR);
}

/** Fold a right answer's time into the personal pace (idle answers are ignored). */
export function updatePace(pace: Pace | undefined, ms: number, expectedSeconds: number): Pace {
  const p = pace ?? PACE_PRIOR;
  const r = timeRatio(ms, expectedSeconds);
  if (r >= IDLE_RATIO || r <= 0) return p;
  const n = Math.min(PACE_WINDOW, p.n + 1);
  return { n, mean: p.mean + (Math.log(r) - p.mean) / n };
}
