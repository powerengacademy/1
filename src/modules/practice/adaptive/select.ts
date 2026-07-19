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
  /** Current mastery for the active topic, 0-100 — the ZPD/fallback score. */
  masteryScore: number;
  /** Ids the learner has already seen this session (avoid immediate repeats). */
  seenIds?: ReadonlySet<string> | string[];
  /**
   * Per-topic mastery (topicId -> 0-100) for turn-to-turn WEAK-FIRST selection
   * (audit C2a). When provided, the selector first steers to the weakest TOUCHED
   * topic present in the candidate pool, THEN ZPD-matches difficulty within it —
   * so a mixed-topic pool feels adaptive every turn, not just in aggregate.
   * Omit for the old pure-ZPD behaviour (single-topic drills don't need it).
   */
  masteryByTopic?: Record<string, number>;
}

/** Pick the unseen-preferred candidate pool (endless practice never dead-ends). */
function candidatePool(
  questions: PublicQuestion[],
  seenIds?: ReadonlySet<string> | string[],
): PublicQuestion[] {
  const seen = seenIds instanceof Set ? seenIds : new Set<string>(seenIds ?? []);
  const unseen = questions.filter((q) => !seen.has(q.id));
  return unseen.length > 0 ? unseen : questions;
}

/** The ZPD-closest question in a pool to `masteryScore`; id tie-break for determinism. */
function closestToZpd(pool: PublicQuestion[], masteryScore: number): PublicQuestion {
  const target = targetDifficulty(masteryScore);
  return pool.reduce((best, candidate) => {
    const bestGap = Math.abs(best.difficultyValue - target);
    const candGap = Math.abs(candidate.difficultyValue - target);
    if (candGap < bestGap) return candidate;
    if (candGap === bestGap && candidate.id < best.id) return candidate;
    return best;
  });
}

/**
 * The weakest TOUCHED topic represented in the pool (audit C2a): among topics the
 * learner has a mastery reading for AND that have a candidate question here, the
 * lowest score. Ties break by topicId for determinism. Returns null when no pooled
 * topic has been touched (fall back to global ZPD then). "Touched" = present in
 * the mastery map — an untouched topic has no reading to call weak.
 */
function weakestTouchedTopic(
  pool: PublicQuestion[],
  masteryByTopic: Record<string, number>,
): string | null {
  let weakestId: string | null = null;
  let weakestScore = Infinity;
  for (const q of pool) {
    const score = masteryByTopic[q.topicId];
    if (score === undefined) continue; // untouched — no reading to rank
    if (
      score < weakestScore ||
      (score === weakestScore && (weakestId === null || q.topicId < weakestId))
    ) {
      weakestScore = score;
      weakestId = q.topicId;
    }
  }
  return weakestId;
}

/**
 * Pick the next question. Two modes:
 *  - WEAK-FIRST (masteryByTopic given): steer to the weakest touched topic in the
 *    pool, then ZPD-match difficulty within that topic using ITS mastery (audit
 *    C2a). Untouched-only / single-topic pools fall through to pure ZPD.
 *  - PURE ZPD (no map): closest difficulty to the learner's ZPD across the pool.
 * Prefers unseen questions; falls back to the full pool when all seen. Null only
 * for an empty pool.
 */
export function selectNextQuestion({
  questions,
  masteryScore,
  seenIds,
  masteryByTopic,
}: SelectQuestionInput): PublicQuestion | null {
  if (questions.length === 0) return null;

  const pool = candidatePool(questions, seenIds);

  if (masteryByTopic) {
    const weakId = weakestTouchedTopic(pool, masteryByTopic);
    if (weakId !== null) {
      const topicPool = pool.filter((q) => q.topicId === weakId);
      // ZPD within the weakest topic, using that topic's own mastery reading.
      return closestToZpd(topicPool, masteryByTopic[weakId] ?? masteryScore);
    }
    // No touched topic in the pool — pure ZPD on the whole pool.
  }

  return closestToZpd(pool, masteryScore);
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
