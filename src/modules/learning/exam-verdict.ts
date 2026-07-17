import { MOCK_PASS_THRESHOLD, REQUIRED_MOCKS } from './readiness';

/**
 * @module modules/learning/exam-verdict
 * ONE band-aware verdict for every graded sitting, derived entirely from the
 * readiness constants (MOCK_PASS_THRESHOLD, REQUIRED_MOCKS) so the post-submit
 * copy can never drift from the exam-ready gate again. The bug this kills: the
 * verdict band told ANY 65%+ passer "do it twice and you're exam-ready" while
 * the actual gate is REQUIRED_MOCKS timed per-paper mocks at MOCK_PASS_THRESHOLD.
 *
 * Pure — no I/O, no React — so the live runners, the attempt replay page, and
 * the tests all share the exact same words and math.
 */

/** How a sitting relates to the exam-ready gate (readiness.ts):
 *  - 'paper'   — a timed single-paper sitting; >= MOCK_PASS_THRESHOLD banks a qualifying mock.
 *  - 'class'   — the whole-class mix (paper_id null); a dress rehearsal, never banks.
 *  - 'chapter' — a short formative chapter check; never banks. */
export type SittingKind = 'paper' | 'class' | 'chapter';

/** Minimum question count for a paper_id-null attempt to count as a FULL sitting
 *  rather than a short chapter exam (mirrors the dashboard's FULL_SIM_MIN_QUESTIONS:
 *  chapter exams target ~15 questions, full papers ~100). */
export const FULL_SITTING_MIN_QUESTIONS = 40;

/** The columns of an exam_attempts row this module classifies from (camelCase). */
export interface SittingRowLike {
  paperId: string | null;
  totalQuestions: number | null;
  durationSeconds: number | null;
  score: number | null;
}

/** Timed = a real clock ran (matches the readiness model's `timed`). */
export function isTimedSitting(row: SittingRowLike): boolean {
  return typeof row.durationSeconds === 'number' && row.durationSeconds > 0;
}

/** A FULL timed sitting (per-paper mock or whole-class sim) — what the /exam
 *  history should list; excludes the short chapter exams. */
export function isFullSitting(row: SittingRowLike): boolean {
  if (!isTimedSitting(row)) return false;
  if (row.paperId !== null) return true; // a per-paper sitting is a full paper by construction
  return (row.totalQuestions ?? 0) >= FULL_SITTING_MIN_QUESTIONS;
}

/** A QUALIFYING mock per the readiness gate: per-paper + timed + >= MOCK_PASS_THRESHOLD. */
export function isQualifyingSitting(row: SittingRowLike): boolean {
  return (
    row.paperId !== null &&
    isTimedSitting(row) &&
    typeof row.score === 'number' &&
    row.score >= MOCK_PASS_THRESHOLD
  );
}

/** Classify a stored attempt row for verdict framing. */
export function sittingKindOf(row: SittingRowLike): SittingKind {
  if (row.paperId !== null && isTimedSitting(row)) return 'paper';
  if ((row.totalQuestions ?? 0) >= FULL_SITTING_MIN_QUESTIONS) return 'class';
  return 'chapter';
}

export type ExamVerdictBand = 'fail' | 'pass' | 'qualifying';

export interface ExamVerdictInput {
  correct: number;
  total: number;
  /** Fraction 0..1 (server-graded). */
  score: number;
  /** The SOPEEC pass bar, fraction 0..1 (65%). */
  passMark: number;
  kind: SittingKind;
  /** Qualifying mocks already banked for THIS paper before this sitting, when
   *  cheaply known (null/undefined = unknown → copy that doesn't need it). */
  qualifyingBefore?: number | null;
}

export interface ExamVerdict {
  band: ExamVerdictBand;
  /** Correct answers needed on this paper length for a qualifying score. */
  qualifyingCorrect: number;
  /** Marks short of the qualifying line (0 when at/above it). */
  marksShortOfQualifying: number;
  /** Banked qualifying mocks INCLUDING this sitting (null when unknown or when
   *  this sitting doesn't bank). */
  qualifyingCount: number | null;
  /** True when qualifyingCount has reached REQUIRED_MOCKS. */
  mockGateMet: boolean;
  /** The one-sentence verdict under the score. */
  detail: string;
}

const plural = (n: number) => (n === 1 ? '' : 's');

/**
 * Build the band-aware verdict. Every number in the copy is derived from the
 * readiness constants or the actual paper length — nothing hardcoded.
 */
export function buildExamVerdict(input: ExamVerdictInput): ExamVerdict {
  const { correct, total, score, passMark, kind } = input;
  const qualPct = Math.round(MOCK_PASS_THRESHOLD * 100);
  const passPct = Math.round(passMark * 100);
  // Smallest correct count with correct/total >= threshold (epsilon guards FP:
  // e.g. 0.85 * 20 must be 17, never ceil to 18).
  const qualifyingCorrect = Math.max(0, Math.ceil(MOCK_PASS_THRESHOLD * total - 1e-9));
  const marksShortOfQualifying = Math.max(0, qualifyingCorrect - correct);

  const band: ExamVerdictBand =
    score < passMark ? 'fail' : score >= MOCK_PASS_THRESHOLD ? 'qualifying' : 'pass';

  const banks = kind === 'paper' && band === 'qualifying';
  const qualifyingCount =
    banks && input.qualifyingBefore !== null && input.qualifyingBefore !== undefined
      ? input.qualifyingBefore + 1
      : null;
  const mockGateMet = qualifyingCount !== null && qualifyingCount >= REQUIRED_MOCKS;

  let detail: string;
  if (band === 'fail') {
    detail = `${correct} of ${total} correct — not yet. Here's exactly where the marks went.`;
  } else if (kind === 'chapter') {
    detail = `Chapter cleared at ${Math.round(score * 100)}%. Chapter checks don't bank toward the ${REQUIRED_MOCKS} qualifying mocks — full paper sittings at ${qualPct}%+ do.`;
  } else if (band === 'pass') {
    detail =
      kind === 'paper'
        ? `A pass at SOPEEC's ${passPct}% bar — but ${marksShortOfQualifying} mark${plural(marksShortOfQualifying)} short of a qualifying mock. Clear ${qualPct}%+ under the clock to bank one of the ${REQUIRED_MOCKS} you need.`
        : `A pass at SOPEEC's ${passPct}% bar — ${marksShortOfQualifying} mark${plural(marksShortOfQualifying)} short of the ${qualPct}% qualifying line. Qualifying mocks are single-paper sittings: pick your paper and clear ${qualPct}%+.`;
  } else if (kind === 'class') {
    detail = `${qualPct}%+ across the whole class — strong. Qualifying mocks are single-paper sittings, so pick a paper and bank it there.`;
  } else if (qualifyingCount === null) {
    detail = `${qualPct}%+ under the clock — this sitting banks as a qualifying mock. ${REQUIRED_MOCKS} of them and the mock gate is yours.`;
  } else if (mockGateMet) {
    detail = `${qualPct}%+ under the clock — that's ${REQUIRED_MOCKS} of ${REQUIRED_MOCKS} qualifying mocks banked. The mock gate is met; keep every objective above the line and you're exam-ready.`;
  } else {
    detail = `${qualPct}%+ under the clock — qualifying mock ${qualifyingCount} of ${REQUIRED_MOCKS} banked.`;
  }

  return { band, qualifyingCorrect, marksShortOfQualifying, qualifyingCount, mockGateMet, detail };
}
