import type { ClassLevel } from '@/contracts';
import { dayDiff } from '@/lib/dates';

/**
 * @module modules/onboarding/pacing
 * The HONEST pacing engine (the onboarding redesign brief, PACING). Pure +
 * deterministic so it is fully unit-tested and identical on server and client.
 *
 * The contract, stated plainly so it can never drift into over-promising:
 *  - Every class has a GRIND FLOOR — the fastest a strong, full-time grinder can
 *    pass properly. We never show a plan below the floor.
 *  - The realistic estimate EXTENDS the floor by (a) how far below ready the
 *    diagnostic puts them and (b) how many hours/week they can actually study.
 *  - We present TWO honest paces (intense vs sustainable) and let the learner
 *    pick. Neither compresses an impossible load.
 *  - If a learner's target date is sooner than the realistic minimum, we tell the
 *    truth and propose a real target.
 *
 * This wraps the engine's numbers (readiness 0-100, objective counts); it does
 * NOT duplicate mastery math. The reveal screen feeds REAL readiness in here.
 */

/** Hours/week for each presented pace. */
export const PACE_HOURS = {
  intense: 12,
  sustainable: 6,
} as const;
export type Pace = keyof typeof PACE_HOURS;
export const PACES = ['intense', 'sustainable'] as const;

export function isPace(v: unknown): v is Pace {
  return v === 'intense' || v === 'sustainable';
}

/**
 * GRIND FLOORS in weeks — the fastest an exceptional, full-time student can pass
 * properly, even acing the diagnostic. Brief floors: 4th ~3 mo, 3rd ~3 mo,
 * 2nd ~6 mo, 1st ~6 mo (≈ 4.33 weeks/month). Specialties anchor near 4th.
 */
export const GRIND_FLOOR_WEEKS: Record<ClassLevel, number> = {
  '5th': 8, // ~2 months — the lightest ticket
  '4th': 13, // ~3 months
  '3rd': 13, // ~3 months
  '2nd': 26, // ~6 months
  '1st': 26, // ~6 months
  refrigeration: 10,
  compressor: 10,
  special_boiler: 10,
};

/**
 * Total study HOURS a fully-prepared candidate needs from a cold start (0%
 * readiness) for each class. The realistic estimate divides the REMAINING hours
 * (scaled by how far below ready they are) by their weekly hours, then floors the
 * result at the grind floor. These are deliberately conservative and honest, not
 * marketing-fast.
 */
export const FULL_PREP_HOURS: Record<ClassLevel, number> = {
  '5th': 120,
  '4th': 180,
  '3rd': 260,
  '2nd': 420,
  '1st': 520,
  refrigeration: 150,
  compressor: 150,
  special_boiler: 150,
};

/** "Exam-ready" readiness target on the 0-100 scale (mirrors the 65% pass line
 *  as a floor; we aim a little above so it isn't a coin-flip). */
export const READY_TARGET = 70;

export interface PaceEstimate {
  pace: Pace;
  hoursPerWeek: number;
  /** Weeks to reach exam-ready, floored at the grind minimum. */
  weeks: number;
  /** Calendar ISO date (YYYY-MM-DD) the pace lands ready, from `from`. */
  readyDate: string;
  /** True when the grind floor — not the hours math — is the binding constraint. */
  floored: boolean;
}

export interface PacingInput {
  classLevel: ClassLevel;
  /** Current readiness 0-100 from the real engine (post-diagnostic baseline). */
  readiness: number;
  /** Reference start date (YYYY-MM-DD). Defaults to today at call site. */
  from: string;
}

/** Add `weeks` whole weeks to an ISO date, returning an ISO date. Pure (UTC). */
export function addWeeksIso(iso: string, weeks: number): string {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  const out = new Date(ms + Math.round(weeks) * 7 * 86_400_000);
  return out.toISOString().slice(0, 10);
}

/** Whole days between two ISO dates (b - a) — delegates to lib/dates' dayDiff
 *  (the single day-arithmetic module); kept as a named export for callers. */
export function daysBetween(a: string, b: string): number {
  return dayDiff(a, b);
}

/**
 * Remaining prep hours for a learner at `readiness` (0-100). At 0% they need the
 * full prep budget; at/above READY_TARGET they need ~0. Linear + clamped — an
 * honest, legible model (not a fake curve).
 */
export function remainingHours(classLevel: ClassLevel, readiness: number): number {
  const full = FULL_PREP_HOURS[classLevel];
  const r = Math.max(0, Math.min(100, readiness));
  const remainingFraction = Math.max(0, (READY_TARGET - r) / READY_TARGET);
  // Even a strong diagnostic still leaves real work — never less than 15% of full.
  return Math.max(full * 0.15, full * remainingFraction);
}

/** Estimate one pace: weeks = ceil(remainingHours / hoursPerWeek), floored. */
export function estimatePace(input: PacingInput, pace: Pace): PaceEstimate {
  const hpw = PACE_HOURS[pace];
  const hours = remainingHours(input.classLevel, input.readiness);
  const rawWeeks = Math.ceil(hours / hpw);
  const floor = GRIND_FLOOR_WEEKS[input.classLevel];
  const weeks = Math.max(floor, rawWeeks);
  return {
    pace,
    hoursPerWeek: hpw,
    weeks,
    readyDate: addWeeksIso(input.from, weeks),
    floored: rawWeeks <= floor,
  };
}

export interface PacingResult {
  /** Both honest paces, intense first. */
  paces: PaceEstimate[];
  /** The grind floor in weeks for this class — the hard minimum. */
  floorWeeks: number;
  /** The soonest realistic ready date (the intense pace). */
  earliestReadyDate: string;
}

/** Compute both presented paces for the reveal. Intense first (faster). */
export function computePacing(input: PacingInput): PacingResult {
  const intense = estimatePace(input, 'intense');
  const sustainable = estimatePace(input, 'sustainable');
  return {
    paces: [intense, sustainable],
    floorWeeks: GRIND_FLOOR_WEEKS[input.classLevel],
    earliestReadyDate: intense.readyDate,
  };
}

export type DateVerdict =
  | { ok: true; weeksAvailable: number }
  | {
      ok: false;
      reason: 'too_soon';
      weeksAvailable: number;
      /** The honest minimum we propose instead. */
      proposedDate: string;
      proposedWeeks: number;
      message: string;
    };

/** Human class label for honest-redirect copy (avoids importing the auth map). */
const CLASS_WORD: Record<ClassLevel, string> = {
  '5th': '5th Class',
  '4th': '4th Class',
  '3rd': '3rd Class',
  '2nd': '2nd Class',
  '1st': '1st Class',
  refrigeration: 'Refrigeration',
  compressor: 'Compressor',
  special_boiler: 'Special Boiler',
};

/**
 * Validate a learner's chosen target date against the realistic minimum (the
 * intense pace). If their date is sooner, we tell the truth and propose the real
 * earliest date — never silently accept an impossible timeline.
 */
export function validateTargetDate(input: PacingInput, targetDate: string): DateVerdict {
  const weeksAvailable = Math.max(0, Math.round(daysBetween(input.from, targetDate) / 7));
  const earliest = estimatePace(input, 'intense');
  if (weeksAvailable >= earliest.weeks) {
    return { ok: true, weeksAvailable };
  }
  const months = Math.round((earliest.weeks / 4.33) * 10) / 10;
  const monthsWord =
    Number.isInteger(months) || months >= 3 ? `~${Math.round(months)} months` : `~${months} months`;
  return {
    ok: false,
    reason: 'too_soon',
    weeksAvailable,
    proposedDate: earliest.readyDate,
    proposedWeeks: earliest.weeks,
    message: `${CLASS_WORD[input.classLevel]} takes at least ${monthsWord} of serious study to pass — that floor comes from the size of the syllabus, not caution. Aiming for ${earliest.readyDate} sets you up to actually pass, not just to sit it.`,
  };
}

export function classWord(classLevel: ClassLevel): string {
  return CLASS_WORD[classLevel];
}
