import { clampMastery } from '@/contracts';

/**
 * @module modules/learning/bands
 * The mastery decision rules every orchestration surface shares (CLAUDE.md §4,
 * §6). Mastery is a 0-100 EMA (see modules/practice/adaptive/mastery). Bands:
 *   weak   < 65  -> priority (a "hole" that blocks readiness)
 *   shaky  65-80 -> keep reviewing
 *   solid  >= 80 -> advance, BUT only after a real sample (>= MIN_SAMPLE)
 * A high score on too few questions is "confirm" (e.g. a strong diagnostic):
 * compress to a short confirmation set rather than trusting it as solid.
 */

/** Below this an objective is a readiness "hole" (== PASS_MARK * 100). */
export const READINESS_TARGET = 65;
/** At/above this mastery is "solid" (mirrors EXAM_READY_MASTERY). */
export const SOLID_MASTERY = 80;
/** Questions answered before "solid" can be declared (guards tiny samples). */
export const MIN_SAMPLE = 5;

export type Band = 'untouched' | 'weak' | 'shaky' | 'confirm' | 'solid';

/** Classify one objective from its mastery (0-100) and attempts count. */
export function classifyObjective(mastery: number, attempts: number): Band {
  const m = clampMastery(mastery);
  if (attempts <= 0 && m <= 0) return 'untouched';
  if (m >= SOLID_MASTERY) return attempts >= MIN_SAMPLE ? 'solid' : 'confirm';
  if (m < READINESS_TARGET) return 'weak';
  return 'shaky';
}

/** True for bands that still need work in the path / coach rotation. */
export function needsWork(band: Band): boolean {
  return band !== 'solid';
}

/**
 * Effective mastery after decay from missed/overdue SRS reviews (CLAUDE.md §5.6:
 * "missed reviews decay mastery, which feeds back into focus"). Raw mastery is
 * never mutated in the DB; this is computed at read time so a neglected topic
 * resurfaces in focus. Bounded so one lapse can't zero a hard-won topic.
 */
export function effectiveMastery(
  mastery: number,
  overdueReviews: number,
  maxOverdueDays: number,
): number {
  const m = clampMastery(mastery);
  if (overdueReviews <= 0) return m;
  const penalty = Math.min(25, overdueReviews * 3 + Math.max(0, maxOverdueDays));
  return clampMastery(m - penalty);
}
