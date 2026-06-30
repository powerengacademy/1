import type { LearnerState, NextAction, NextActionResolver } from '@/contracts';
import { EXAM_READY_MASTERY, WEAK_TOPIC_MASTERY } from '@/contracts';

/**
 * Flow engine (CLAUDE.md §6, §12) — the core differentiator.
 *
 * Pure, deterministic, and ALWAYS returns a sensible NextAction (never null).
 * The dashboard primary button + `NextBestActionButton` render the result.
 *
 * Decision order (do not reorder — the dashboard depends on this priority):
 *   1. No diagnostic completed        -> `diagnostic`     (place the learner)
 *   2. Reviews due                    -> `review`         (protect retention first)
 *   3. Exam soon + weakest topic weak -> `drill_weak`     (close gaps before exam)
 *   4. Exam soon + high mastery       -> `exam_sim`       (rehearse under timing)
 *   5. A next unmastered topic exists -> `next_topic`     (advance with the tutor)
 *   6. Fallback                       -> `explore_catalog`(nothing else to surface)
 *
 * "Exam soon" = an exam date is set AND it is within `EXAM_SOON_DAYS` (or already
 * here/overdue). Mastery thresholds come from the shared contracts so the gauge,
 * weak-area bars, and the flow engine all agree on what "weak"/"ready" means.
 */

/** An exam within this many days counts as "soon" for the flow engine (§6). */
export const EXAM_SOON_DAYS = 30;

/** True when the learner has an exam date that is approaching (or here/overdue). */
export function isExamSoon(state: Pick<LearnerState, 'examDate' | 'daysUntilExam'>): boolean {
  if (!state.examDate) return false;
  if (state.daysUntilExam === null) return false;
  return state.daysUntilExam <= EXAM_SOON_DAYS;
}

export const resolveNextAction: NextActionResolver = (state: LearnerState): NextAction => {
  // 1. New learner / never placed -> diagnostic.
  if (!state.hasCompletedDiagnostic) {
    return {
      type: 'diagnostic',
      label: 'Take your placement diagnostic',
      href: '/onboarding/diagnostic',
      reason: 'We need a baseline to personalize your path. It takes about 10 minutes.',
    };
  }

  // 2. Spaced-repetition reviews due -> protect retention before anything new.
  if (state.dueReviewCount > 0) {
    const n = state.dueReviewCount;
    return {
      type: 'review',
      label: `Review now (${n})`,
      href: '/review',
      reason: `${n} review${n === 1 ? '' : 's'} due — clear them first so nothing slips. ~5 min · keeps what you've learned from fading.`,
    };
  }

  // 2b. Near-mastery topic (55–64%) — one session from crossing the pass line.
  // Surfaces before exam-pressure routing so the goal-gradient can fire at any time.
  if (state.nearMasteryTopic) {
    const t = state.nearMasteryTopic;
    return {
      type: 'near_mastery',
      label: `Finish off ${t.title}`,
      href: `/practice?topic=${t.topicId}`,
      reason: `${t.title} is at ${Math.round(t.score)}% — one short session and it crosses the pass line.`,
      topicId: t.topicId,
    };
  }

  const examSoon = isExamSoon(state);

  // 3. Exam approaching with a weak topic -> drill the weakest first.
  if (examSoon && state.weakestTopic && state.weakestTopic.score < WEAK_TOPIC_MASTERY) {
    const t = state.weakestTopic;
    return {
      type: 'drill_weak',
      label: `Drill ${t.title}`,
      href: `/practice?topic=${t.topicId}`,
      reason: `Your exam is close and ${t.title} is your weakest objective (${Math.round(
        t.score,
      )}%). Close the gap first.`,
      topicId: t.topicId,
    };
  }

  // 4. Exam approaching and overall mastery is exam-ready -> rehearse under timing.
  if (examSoon && state.averageMastery >= EXAM_READY_MASTERY) {
    return {
      type: 'exam_sim',
      label: 'Run a timed exam simulation',
      href: '/exam',
      reason: `You are exam-ready (${Math.round(
        state.averageMastery,
      )}% mastery). Rehearse the real format under the clock.`,
    };
  }

  // 5. There is still an unmastered topic -> advance IN THE LEARNING PATH.
  // Canonical routing (Stage 0 reconciliation): the dashboard funnels "advance"
  // into the in-path learning flow — /learn owns precise objective routing
  // (lesson -> practice -> mastery) and surfaces this exact objective as the
  // highlighted resume — instead of opening the tutor directly. This keeps the
  // dashboard and /learn pointed at ONE flow; the two screens fully merge into the
  // class-home hub in Stage 3.
  if (state.nextUnmasteredTopic) {
    const t = state.nextUnmasteredTopic;
    return {
      type: 'next_topic',
      label: `Today: ${t.title}`,
      href: '/learn',
      reason: `Pick up where you left off — ${t.title} is your next objective.`,
      topicId: t.topicId,
    };
  }

  // 6. Fallback — always return a sensible action (§12).
  return {
    type: 'explore_catalog',
    label: 'Explore the course catalog',
    href: '/courses',
    reason: 'Nothing is queued right now. Browse courses to choose what to learn next.',
  };
};
