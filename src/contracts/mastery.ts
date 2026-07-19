import { MASTERY_MAX, MASTERY_MIN, MASTERY_THRESHOLD } from './constants';

/**
 * Mastery presentation contract. The single source of truth for turning a 0-100
 * mastery score into a status "tone" — one set of decision lines (audit C3c):
 * (>=80 good, >=65 mid, >0 low, 0 empty). Used by the GaugeDial, ProgressRing,
 * weak-area bars, and quiz verdicts so the threshold semantics are consistent.
 */

export type MasteryTone = 'good' | 'mid' | 'low' | 'empty';

/** Clamp any number into the valid 0-100 mastery range. */
export function clampMastery(score: number): number {
  return Math.max(MASTERY_MIN, Math.min(MASTERY_MAX, score));
}

/** Map a mastery score to its zone tone (matches prototype gauge() color logic). */
export function masteryTone(score: number): MasteryTone {
  const s = clampMastery(score);
  if (s >= MASTERY_THRESHOLD.GOOD) return 'good';
  if (s >= MASTERY_THRESHOLD.MID) return 'mid';
  if (s > 0) return 'low';
  return 'empty';
}

/** The hex colors each zone maps to (kept in sync with the --gauge-* CSS vars in
 *  globals.css — FORGE instrument zones: green solid / amber climbing / red below). */
export const MASTERY_TONE_COLOR: Record<MasteryTone, string> = {
  good: '#157f4e', // green — solid / above the line
  mid: '#946100', // amber-gold — climbing (separated in hue from forge-orange)
  low: '#c6342a', // danger red — well below the line
  empty: '#e2ded5',
};
