import { SM2 } from '@/contracts';
import type { SrsReviewInput, SrsReviewOutput, SrsScheduler } from '@/contracts';

/**
 * SM-2 spaced-repetition scheduler (CLAUDE.md §5.6, ARCHITECTURE.md §6).
 *
 * Pure, deterministic implementation of the classic SuperMemo-2 algorithm,
 * honoring the `SrsScheduler` contract and the shared `SM2` constants:
 *   - min ease 1.3, default ease 2.5
 *   - first interval 1 day, second interval 6 days
 *   - grade >= SM2.PASS_GRADE (3) advances the card; below resets the interval
 *     and increments `lapses`.
 *
 * No I/O — the caller persists the returned `SrsReviewOutput`.
 */

/**
 * SM-2 ease-factor update: EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)).
 * Clamped to a floor of `SM2.MIN_EASE`.
 */
export function nextEase(ease: number, grade: number): number {
  const q = grade;
  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const updated = ease + delta;
  return Math.max(SM2.MIN_EASE, updated);
}

/**
 * The SM-2 scheduler. Given the card's current state and the recall grade,
 * returns the next ease, interval, reps, lapses, and days-until-due.
 */
export const scheduleSrsReview: SrsScheduler = (input: SrsReviewInput): SrsReviewOutput => {
  const { ease, intervalDays, reps, lapses, grade } = input;

  const passed = grade >= SM2.PASS_GRADE;
  // Ease is updated on every review (passing or lapsing) per SM-2.
  const updatedEase = nextEase(ease, grade);

  if (!passed) {
    // Lapse: the learner failed to recall. Reset the learning phase. The card
    // becomes due again immediately (next first-interval review), reps reset to
    // 0, and the lapse counter increments.
    return {
      ease: updatedEase,
      intervalDays: SM2.FIRST_INTERVAL_DAYS,
      reps: 0,
      lapses: lapses + 1,
      dueInDays: SM2.FIRST_INTERVAL_DAYS,
    };
  }

  const updatedReps = reps + 1;

  let updatedInterval: number;
  if (updatedReps === 1) {
    updatedInterval = SM2.FIRST_INTERVAL_DAYS;
  } else if (updatedReps === 2) {
    updatedInterval = SM2.SECOND_INTERVAL_DAYS;
  } else {
    // From the third successful rep on, scale the previous interval by the ease.
    // Floor at previous+1 so a pass ALWAYS lengthens the interval, per canonical
    // SM-2 (I(n) = max(I(n-1)+1, round(I(n-1)*EF))). Defensive: the reachable
    // path already grows (I(n-1)>=6, EF>=1.3 -> round(>=7.8)), but this guards
    // any small-interval state from freezing a card at a fixed cadence forever.
    updatedInterval = Math.max(intervalDays + 1, Math.round(intervalDays * updatedEase));
  }

  return {
    ease: updatedEase,
    intervalDays: updatedInterval,
    reps: updatedReps,
    lapses,
    dueInDays: updatedInterval,
  };
};
