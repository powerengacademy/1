import { clampMastery } from '@/contracts';
import type { PublicQuestion } from '@/contracts';

/**
 * Adaptive question selection by mastery + difficulty (CLAUDE.md §4 ZPD,
 * "challenge matched to skill"). Pure + deterministic given a tie-break order.
 *
 * The goal is to keep the learner in the zone of proximal development: target a
 * difficulty just above current mastery — hard enough to be productive, not so
 * hard it collapses into guessing. We map mastery (0-100) onto the question
 * difficulty scale (1-5) and pick the unseen question whose difficulty is
 * closest to that target.
 */

/** Map a 0-100 mastery score to a target difficulty on the 1-5 scale. */
export function targetDifficulty(masteryScore: number): number {
  const m = clampMastery(masteryScore);
  // 0 mastery -> ~1.4 (easy-ish, slight stretch); 100 mastery -> 5 (hardest).
  // Linear with a small floor so a brand-new learner is not stuck at trivial.
  return 1 + (m / 100) * 4 + 0.4 * (1 - m / 100);
}

export interface SelectQuestionInput {
  /** The candidate pool (already access-/topic-filtered by the caller). */
  questions: PublicQuestion[];
  /** Current mastery for the active topic, 0-100. */
  masteryScore: number;
  /** Ids the learner has already seen this session (avoid immediate repeats). */
  seenIds?: ReadonlySet<string> | string[];
}

/**
 * Pick the next question whose difficulty best matches the learner's ZPD.
 * Prefers unseen questions; if all have been seen, falls back to the full pool
 * (endless practice never dead-ends). Returns null only for an empty pool.
 */
export function selectNextQuestion({
  questions,
  masteryScore,
  seenIds,
}: SelectQuestionInput): PublicQuestion | null {
  if (questions.length === 0) return null;

  const seen =
    seenIds instanceof Set ? seenIds : new Set<string>(seenIds ?? []);
  const unseen = questions.filter((q) => !seen.has(q.id));
  const pool = unseen.length > 0 ? unseen : questions;

  const target = targetDifficulty(masteryScore);

  // Closest difficulty to target; deterministic tie-break by id for stability.
  return pool.reduce((best, candidate) => {
    const bestGap = Math.abs(best.difficultyValue - target);
    const candGap = Math.abs(candidate.difficultyValue - target);
    if (candGap < bestGap) return candidate;
    if (candGap === bestGap && candidate.id < best.id) return candidate;
    return best;
  });
}

/**
 * Order a whole topic pool from easiest-relative-to-ZPD outward — useful for
 * building a practice queue. Stable sort by gap to the target difficulty.
 */
export function orderByZpd(questions: PublicQuestion[], masteryScore: number): PublicQuestion[] {
  const target = targetDifficulty(masteryScore);
  return [...questions].sort((a, b) => {
    const gap = Math.abs(a.difficultyValue - target) - Math.abs(b.difficultyValue - target);
    if (gap !== 0) return gap;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
