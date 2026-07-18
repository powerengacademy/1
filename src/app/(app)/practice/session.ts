/**
 * Practice session container — the PURE sizing/completion logic behind the
 * bounded practice set (UX loop-closure: practice was a bottomless loop, so a
 * plan step like "Drill · 12m" could literally never complete).
 *
 * Entry rules (mirrors how the rest of the app links into /practice today):
 *  - An explicit `?session=N` always opens a bounded PLAN set of N (clamped).
 *  - A scoped drill entry (`?topic=…` from the plan / coach / dashboard
 *    "drill this", or `?focus=weak` from the coach's Start Drill) opens a PLAN
 *    set of the default size — those links carry no session hint today and
 *    their sources (modules/learning/coach.ts, SessionPlanCard) are outside
 *    this route's ownership, so the default is derived here instead.
 *  - A standalone visit stays ENDLESS, but pauses at a lightweight
 *    "Set complete — keep going?" checkpoint every set (the review runner's
 *    set-checkpoint pattern, echoed).
 */

/** Default questions per set (~the plan's "Drill · 12m" step, one question/min). */
export const DEFAULT_SET_SIZE = 12;
/** Clamp bounds for a caller-supplied ?session=N (guards nonsense URLs). */
export const MIN_SET_SIZE = 4;
export const MAX_SET_SIZE = 50;

export type PracticeSessionMode = 'plan' | 'endless';

export interface PracticeSessionConfig {
  /**
   * 'plan'    — entered from a plan/coach/drill link: the first finished set
   *             shows a full completion screen ("Done" back to the plan).
   * 'endless' — a standalone visit: sets pause at a lightweight checkpoint.
   */
  mode: PracticeSessionMode;
  /** Questions per set (before clamping to the served pool). */
  setSize: number;
}

/** Clamp a requested set size into the sane URL range (truncates fractions). */
export function clampSetSize(n: number): number {
  return Math.min(MAX_SET_SIZE, Math.max(MIN_SET_SIZE, Math.trunc(n)));
}

/**
 * Resolve the session container for this page load.
 * `scopedEntry` is true when a drill scope actually applied (?topic matched a
 * servable objective, or ?focus=weak found weak spots) — an unknown scope
 * silently falls back to the whole pool and is treated as a standalone visit.
 */
export function resolveSessionConfig(input: {
  sessionParam?: string;
  scopedEntry?: boolean;
}): PracticeSessionConfig {
  const parsed =
    typeof input.sessionParam === 'string' ? Number.parseInt(input.sessionParam, 10) : Number.NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return { mode: 'plan', setSize: clampSetSize(parsed) };
  }
  if (input.scopedEntry) return { mode: 'plan', setSize: DEFAULT_SET_SIZE };
  return { mode: 'endless', setSize: DEFAULT_SET_SIZE };
}

/**
 * The set size actually served: never larger than the pool (a thin objective
 * with 8 questions runs as an honest set of 8, not a set of 12 with repeats),
 * never below 1 (a degenerate pool must not divide by zero).
 */
export function effectiveSetSize(setSize: number, poolSize: number): number {
  if (poolSize <= 0) return Math.max(1, setSize);
  return Math.max(1, Math.min(setSize, poolSize));
}

export interface SetProgress {
  /** Answered within the current set (equals setSize exactly at a boundary). */
  inSet: number;
  /** True at the moment a set has just been fully answered (checkpoint due). */
  atBoundary: boolean;
  /** Fully answered sets so far. */
  setsCompleted: number;
}

/** Where `answeredTotal` graded answers land relative to sets of `setSize`. */
export function setProgress(answeredTotal: number, setSize: number): SetProgress {
  const size = Math.max(1, setSize);
  const raw = answeredTotal % size;
  const atBoundary = answeredTotal > 0 && raw === 0;
  return {
    inSet: atBoundary ? size : raw,
    atBoundary,
    setsCompleted: Math.floor(answeredTotal / size),
  };
}

/**
 * Net mastery movement across every topic touched this session (rounded), or
 * null when no graded answer has produced a mastery reading yet — the
 * completion screen only claims movement when the data is actually at hand.
 */
export function masteryMovement(
  startByTopic: Record<string, number>,
  currentByTopic: Record<string, number>,
): number | null {
  const touched = Object.keys(startByTopic);
  if (touched.length === 0) return null;
  let sum = 0;
  for (const topicId of touched) {
    const current = currentByTopic[topicId];
    if (typeof current === 'number') sum += current - (startByTopic[topicId] ?? 0);
  }
  return Math.round(sum);
}

export interface MasteryDrop {
  topicId: string;
  /** Rounded per-topic movement — always negative here (e.g. -8). */
  delta: number;
}

/**
 * The topics whose mastery moved DOWN this session, WORST FIRST. Backs the
 * completion card's re-teach reframe: a net negative movement is never served
 * as a bare "-24" instrument stat — it becomes a plain-language line linking
 * the worst-hit objective's lesson. Pure and non-mutating.
 */
export function masteryDrops(
  startByTopic: Record<string, number>,
  currentByTopic: Record<string, number>,
): MasteryDrop[] {
  const drops: MasteryDrop[] = [];
  for (const [topicId, start] of Object.entries(startByTopic)) {
    const current = currentByTopic[topicId];
    if (typeof current !== 'number') continue;
    const delta = Math.round(current - start);
    if (delta < 0) drops.push({ topicId, delta });
  }
  return drops.sort((a, b) => a.delta - b.delta);
}
