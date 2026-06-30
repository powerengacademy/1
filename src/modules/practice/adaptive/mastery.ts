import { clampMastery } from '@/contracts';

/**
 * Mastery update on a practice attempt (CLAUDE.md §4.1 learner model, §7
 * "mastery climbing"). Pure: produces the next mastery score + attempt count
 * from the current state and the outcome of one attempt. Persistence is the
 * caller's job (writes to the `mastery` table under RLS).
 *
 * We use an exponential moving average toward the outcome target (100 for a
 * correct answer, 0 for wrong), weighted by the question difficulty so that
 * nailing a hard question moves the needle more than an easy one, and missing an
 * easy one costs more than missing a hard one. This keeps the gauge responsive
 * early (few attempts) yet stable once a topic is well-practiced.
 */

export interface MasteryUpdateInput {
  /** Current mastery, 0-100. */
  current: number;
  /** Whether the attempt was correct. */
  correct: boolean;
  /** Question difficulty on the 1-5 scale (defaults to 3 = medium). */
  difficultyValue?: number;
  /** How many attempts already contribute to `current` (for early responsiveness). */
  attemptsCount?: number;
}

export interface MasteryUpdateResult {
  score: number;
  attemptsCount: number;
}

const BASE_ALPHA = 0.18; // steady-state learning rate
const EARLY_BOOST_ATTEMPTS = 5; // first few attempts move faster

export function updateMastery({
  current,
  correct,
  difficultyValue = 3,
  attemptsCount = 0,
}: MasteryUpdateInput): MasteryUpdateResult {
  const cur = clampMastery(current);
  const target = correct ? 100 : 0;

  // Difficulty weighting in [0.5, 1.5]: harder questions carry more signal.
  const diff = Math.min(5, Math.max(1, difficultyValue));
  const diffWeight = 0.5 + (diff - 1) * 0.25; // 1->0.5, 3->1.0, 5->1.5
  // A correct hard answer and a wrong easy answer both deserve extra weight.
  const directionalWeight = correct ? diffWeight : 2 - diffWeight;

  // Early attempts learn faster, decaying toward BASE_ALPHA.
  const earlyFactor =
    attemptsCount < EARLY_BOOST_ATTEMPTS
      ? 1 + (EARLY_BOOST_ATTEMPTS - attemptsCount) / EARLY_BOOST_ATTEMPTS
      : 1;

  const alpha = Math.min(0.6, BASE_ALPHA * directionalWeight * earlyFactor);
  const next = cur + (target - cur) * alpha;

  return {
    score: Math.round(clampMastery(next)),
    attemptsCount: attemptsCount + 1,
  };
}
