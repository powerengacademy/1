/**
 * @module coach/fsrs
 * FSRS-5 memory model (open-spaced-repetition), the successor to SM-2. Per item it
 * tracks Difficulty (1-10), Stability (days until recall falls to 90%) and
 * Retrievability (recall probability now, decaying continuously).
 * Default parameters are FSRS-5's published defaults; they can be re-fitted per
 * learner population once we have real review logs.
 */

/** 1 Again · 2 Hard · 3 Good · 4 Easy */
export type Grade = 1 | 2 | 3 | 4;

export const FSRS_W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
  1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81; // makes R(S, S) = 0.9
export const DAY_MS = 86_400_000;
const w = (i: number): number => FSRS_W[i] as number;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Probability of recall after `days` with stability `s`. */
export function retrievability(days: number, s: number): number {
  if (days <= 0) return 1;
  return Math.pow(1 + (FACTOR * days) / s, DECAY);
}

/** Days until recall falls to `r` (inverse of retrievability). */
export function intervalFor(s: number, r = 0.9): number {
  return (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
}

export function initStability(g: Grade): number {
  return w(g - 1);
}

export function initDifficulty(g: Grade): number {
  return clamp(w(4) - Math.exp(w(5) * (g - 1)) + 1, 1, 10);
}

export function nextDifficulty(d: number, g: Grade): number {
  const delta = -w(6) * (g - 3);
  const damped = d + (delta * (10 - d)) / 9; // linear damping: changes shrink near 10
  return clamp(w(7) * initDifficulty(4) + (1 - w(7)) * damped, 1, 10); // mean reversion
}

/** Stability after a successful recall (grade 2-4) at retrievability r. */
export function recallStability(d: number, s: number, r: number, g: Grade): number {
  const hard = g === 2 ? w(15) : 1;
  const easy = g === 4 ? w(16) : 1;
  return s * (1 + Math.exp(w(8)) * (11 - d) * Math.pow(s, -w(9)) * (Math.exp(w(10) * (1 - r)) - 1) * hard * easy);
}

/** Stability after a lapse (grade 1); never above the previous stability. */
export function forgetStability(d: number, s: number, r: number): number {
  const f = w(11) * Math.pow(d, -w(12)) * (Math.pow(s + 1, w(13)) - 1) * Math.exp(w(14) * (1 - r));
  return Math.min(s, f);
}

/** Same-day review (elapsed < 1 day): FSRS-5 short-term stability update. */
export function shortTermStability(s: number, g: Grade): number {
  return Math.max(0.01, s * Math.exp(w(17) * (g - 3 + w(18))));
}

export interface Mem {
  s: number;
  d: number;
  /** Epoch ms of last review. */
  last: number;
}

/** Apply one graded review to a memory (or create it). Pure. */
export function review(mem: Mem | null, g: Grade, at: number): Mem {
  if (!mem) return { s: initStability(g), d: initDifficulty(g), last: at };
  const days = (at - mem.last) / DAY_MS;
  const d = nextDifficulty(mem.d, g);
  if (days < 1) return { s: shortTermStability(mem.s, g), d, last: at };
  const r = retrievability(days, mem.s);
  const s = g === 1 ? forgetStability(mem.d, mem.s, r) : recallStability(mem.d, mem.s, r, g);
  return { s: Math.max(0.01, s), d, last: at };
}

/** Recall probability of a memory at time `at`. */
export function recallAt(mem: Mem | null | undefined, at: number): number {
  if (!mem) return 0;
  return retrievability((at - mem.last) / DAY_MS, mem.s);
}
