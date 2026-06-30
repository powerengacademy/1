import type { Mastery, Topic, TopicRef } from '@/contracts';
import { clampMastery, masteryTone, EXAM_READY_MASTERY, WEAK_TOPIC_MASTERY } from '@/contracts';

/**
 * Mastery aggregation for the dashboard (CLAUDE.md §5.7, §6).
 *
 * Pure functions over the learner's per-topic `Mastery` rows + the course
 * `Topic` tree. They produce the numbers the GaugeDials, progress ring, weak-area
 * shortcuts, and the flow engine reason over. A topic with no Mastery row scores
 * 0 (untouched) so coverage is honest — averaging only practiced topics would
 * overstate readiness. All thresholds come from the shared contracts.
 */

/** A topic joined to its (possibly absent) mastery score, ready to render/sort. */
export interface TopicMastery {
  topicId: string;
  title: string;
  /** 0-100, clamped. 0 when the learner has never practiced this topic. */
  score: number;
  /** Whether a Mastery row exists (vs. assumed-zero). */
  practiced: boolean;
  tone: ReturnType<typeof masteryTone>;
}

/** Roll-up of the learner's mastery across a topic set. */
export interface MasterySummary {
  /** Average mastery across ALL topics (untouched = 0). 0-100. */
  averageMastery: number;
  /** Average across only the topics the learner has practiced. 0-100. */
  practicedAverage: number;
  topicCount: number;
  practicedCount: number;
  masteredCount: number; // score >= EXAM_READY_MASTERY
  weakCount: number; // score < WEAK_TOPIC_MASTERY
  examReady: boolean; // averageMastery >= EXAM_READY_MASTERY
  topics: TopicMastery[];
  weakestTopic: TopicRef | null;
  nextUnmasteredTopic: TopicRef | null;
  /** Highest-scoring topic still below the pass line (55–64%) — near-mastery nudge target. */
  nearMasteryTopic: TopicRef | null;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Join topics to mastery rows, defaulting unpracticed topics to 0. */
export function joinTopicMastery(topics: Topic[], mastery: Mastery[]): TopicMastery[] {
  const byTopic = new Map<string, Mastery>();
  for (const m of mastery) byTopic.set(m.topicId, m);

  return topics.map((t) => {
    const row = byTopic.get(t.id);
    const score = row ? clampMastery(row.score) : 0;
    return {
      topicId: t.id,
      title: t.title,
      score,
      practiced: Boolean(row),
      tone: masteryTone(score),
    };
  });
}

/** Aggregate joined topic mastery into the dashboard summary the flow engine uses. */
export function summarizeMastery(joined: TopicMastery[]): MasterySummary {
  const topicCount = joined.length;
  const practiced = joined.filter((t) => t.practiced);
  const practicedCount = practiced.length;

  const totalScore = joined.reduce((sum, t) => sum + t.score, 0);
  const practicedScore = practiced.reduce((sum, t) => sum + t.score, 0);

  const averageMastery = topicCount > 0 ? round(totalScore / topicCount) : 0;
  const practicedAverage = practicedCount > 0 ? round(practicedScore / practicedCount) : 0;

  const masteredCount = joined.filter((t) => t.score >= EXAM_READY_MASTERY).length;
  const weakCount = joined.filter((t) => t.score < WEAK_TOPIC_MASTERY).length;

  // Weakest topic: lowest score; ties broken by title for determinism.
  let weakest: TopicMastery | null = null;
  for (const t of joined) {
    if (!weakest || t.score < weakest.score || (t.score === weakest.score && t.title < weakest.title)) {
      weakest = t;
    }
  }

  // Next unmastered: the first not-yet-mastered topic in syllabus order (input order).
  const nextUnmastered = joined.find((t) => t.score < EXAM_READY_MASTERY) ?? null;

  // Near-mastery: highest score in the 55–64 range (just below pass line — one session away).
  const NEAR_MASTERY_MIN = 55;
  const NEAR_MASTERY_MAX = 64;
  let nearMastery: TopicMastery | null = null;
  for (const t of joined) {
    if (t.score >= NEAR_MASTERY_MIN && t.score <= NEAR_MASTERY_MAX) {
      if (!nearMastery || t.score > nearMastery.score) nearMastery = t;
    }
  }

  const toRef = (t: TopicMastery | null): TopicRef | null =>
    t ? { topicId: t.topicId, title: t.title, score: t.score } : null;

  return {
    averageMastery,
    practicedAverage,
    topicCount,
    practicedCount,
    masteredCount,
    weakCount,
    examReady: averageMastery >= EXAM_READY_MASTERY,
    topics: joined,
    weakestTopic: toRef(weakest),
    nextUnmasteredTopic: toRef(nextUnmastered),
    nearMasteryTopic: toRef(nearMastery),
  };
}

/** Convenience: topics sorted weakest-first for the "weak area shortcuts" surface. */
export function weakestFirst(joined: TopicMastery[]): TopicMastery[] {
  return [...joined].sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));
}

/**
 * Overall mastery as a single-rounded integer (0–100). The ONE canonical number
 * for both the AnalyticsStrip readout and the ClimbSummary gauge — rounded
 * exactly once over the raw topic scores, so the two readouts never disagree by
 * a point (the .1-decimal rounding in `summarizeMastery` is for internal
 * thresholds, not display).
 */
export function overallMastery(topics: { score: number }[]): number {
  if (topics.length === 0) return 0;
  return Math.round(topics.reduce((sum, t) => sum + t.score, 0) / topics.length);
}
