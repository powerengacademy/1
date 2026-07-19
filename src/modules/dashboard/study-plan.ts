import { dayDiff } from './streak';

/**
 * Study plan + exam countdown (CLAUDE.md §5.2 "path to exam-ready", §6
 * goal-gradient). Pure functions: given the exam date and the remaining work,
 * produce the countdown and a realistic daily target ("~N topics/day to stay on
 * track").
 *
 * READINESS IS NOT COMPUTED HERE (audit C3a). The old `readinessPercent` /
 * `examReady` fields were a SECOND, divergent readiness engine (a flat
 * averageMastery / EXAM_READY_MASTERY) that could contradict the canonical
 * `computeReadiness` shown everywhere on screen. They are gone; every surface
 * reads `overview.readiness`. This module now owns ONLY the countdown + pacing.
 */

export interface ExamCountdown {
  /** Whole days until the exam (negative if past). null when no exam date set. */
  daysUntilExam: number | null;
  /** Human label, e.g. "12 days", "Tomorrow", "Today", "2 days ago". */
  label: string;
  /** True when the exam date has passed. */
  isPast: boolean;
}

export interface StudyPlan {
  /** Topics still below the exam-ready threshold. */
  topicsRemaining: number;
  countdown: ExamCountdown;
  /** Suggested topics to bring to mastery per day to be ready in time (null if no exam / nothing left). */
  topicsPerDay: number | null;
  /** A short, encouraging plan line for the dashboard. */
  message: string;
}

/** Compute the exam countdown from a YYYY-MM-DD exam date relative to `today`. */
export function computeCountdown(examDate: string | null, today: string): ExamCountdown {
  if (!examDate) {
    return { daysUntilExam: null, label: 'No exam date set', isPast: false };
  }
  const days = dayDiff(today, examDate);
  const isPast = days < 0;
  let label: string;
  if (days === 0) label = 'Today';
  else if (days === 1) label = 'Tomorrow';
  else if (days > 1) label = `${days} days`;
  else if (days === -1) label = 'Yesterday';
  else label = `${Math.abs(days)} days ago`;
  return { daysUntilExam: days, label, isPast };
}

/**
 * The encouraging plan line, derived from the (canonical) exam-ready state and
 * the pacing inputs. Exported so the StudyPlanCard can render a message that
 * matches the ONE readiness number shown across the app (computeReadiness) — the
 * caller passes the canonical `examReady`, never a second avg-mastery judgment.
 */
export function studyPlanMessage(
  examReady: boolean,
  countdown: ExamCountdown,
  topicsPerDay: number | null,
  topicsRemaining: number,
): string {
  if (examReady) {
    return countdown.daysUntilExam !== null && !countdown.isPast
      ? 'You are exam-ready. Keep reviewing and run timed simulations until exam day.'
      : 'You are exam-ready. Keep your skills sharp with reviews and simulations.';
  }
  if (topicsPerDay !== null) {
    return `Master about ${topicsPerDay} ${
      topicsPerDay === 1 ? 'topic' : 'topics'
    } per day to be exam-ready in time.`;
  }
  if (countdown.isPast) {
    return 'Your exam date has passed. Update it in your profile to get a fresh plan.';
  }
  if (topicsRemaining > 0) {
    return `${topicsRemaining} ${
      topicsRemaining === 1 ? 'topic' : 'topics'
    } left to reach exam-ready. Set an exam date to pace yourself.`;
  }
  return 'Add an exam date to build your path to exam-ready.';
}

/**
 * Build the study plan from aggregates. Readiness/exam-ready is intentionally
 * NOT decided here (audit C3a) — it lives in computeReadiness. This produces the
 * countdown + daily pacing only; "nothing left to master" (topicsRemaining === 0)
 * stands in for "no daily target needed".
 * @param topicsRemaining topics still below exam-ready
 * @param examDate YYYY-MM-DD or null
 * @param today YYYY-MM-DD
 */
export function buildStudyPlan(
  topicsRemaining: number,
  examDate: string | null,
  today: string,
): StudyPlan {
  const countdown = computeCountdown(examDate, today);
  const nothingLeft = topicsRemaining <= 0;

  const topicsPerDay =
    !nothingLeft &&
    countdown.daysUntilExam !== null &&
    countdown.daysUntilExam > 0
      ? Math.ceil(topicsRemaining / countdown.daysUntilExam)
      : null;
  // The message's "exam-ready" framing is a pacing helper only; the canonical
  // exam-ready state is supplied by the caller (computeReadiness) when a card
  // renders. Here we pass `nothingLeft` as the pacing proxy so a fully-mastered
  // path still reads encouragingly.
  const message = studyPlanMessage(nothingLeft, countdown, topicsPerDay, topicsRemaining);

  return {
    topicsRemaining,
    countdown,
    topicsPerDay,
    message,
  };
}
