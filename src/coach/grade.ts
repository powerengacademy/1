/**
 * @module coach/grade
 * Turns an answer into an FSRS grade WITHOUT asking the learner how sure they were
 * (founder decision 2026-12-06: a confidence tap would get annoying). Certainty is
 * inferred from response time against how long the question should take:
 *
 *   wrong                                   → 1 Again
 *   right but much slower than expected     → 2 Hard   (hesitant: fragile memory)
 *   right at a normal pace                  → 3 Good
 *   right and fast, on a question new to you → 4 Easy  (fluent; not memorised)
 *
 * A very long time (walked away, interrupted) carries no signal: graded as normal.
 * A fast WRONG answer is a confident error: it becomes a priority Trap (hypercorrection
 * research: confident errors are corrected well by feedback but tend to return).
 */
import type { Grade } from './fsrs';
import type { QuestionKind } from './types';

export const EXPECTED_SECONDS: Record<QuestionKind, number> = {
  recall: 30,
  fill: 30,
  except: 45,
  multi: 60,
  scenario: 70,
  lookup: 90,
  calc: 120,
};

export const TIMING = {
  /** Right answers slower than this multiple of the expected time count as Hard. */
  SLOW: 2.0,
  /** Right answers faster than this multiple count as Easy (first sighting only). */
  FAST: 0.5,
  /** Beyond this multiple the time is ignored (idle, interrupted). */
  IDLE: 8,
  /** Wrong answers faster than this multiple are confident errors. */
  CONFIDENT_WRONG: 0.6,
} as const;

export interface GradeInput {
  correct: boolean;
  ms: number;
  expectedSeconds: number;
  /** Has the learner answered this exact question before? */
  seenBefore: boolean;
}

export function inferGrade({ correct, ms, expectedSeconds, seenBefore }: GradeInput): Grade {
  if (!correct) return 1;
  const ratio = ms / 1000 / Math.max(5, expectedSeconds);
  if (ratio >= TIMING.IDLE) return 3;
  if (ratio > TIMING.SLOW) return 2;
  // Fast on a question seen before is likely recognition of the item, not the idea.
  if (ratio < TIMING.FAST && !seenBefore) return 4;
  return 3;
}

/** A wrong answer given quickly: the learner believed something false. */
export function isConfidentError({ correct, ms, expectedSeconds }: GradeInput): boolean {
  return !correct && ms / 1000 < TIMING.CONFIDENT_WRONG * Math.max(5, expectedSeconds);
}
