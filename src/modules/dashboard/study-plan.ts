import { EXAM_READY_MASTERY } from '@/contracts';
import { dayDiff } from './streak';

/**
 * Study plan + exam countdown (CLAUDE.md §5.2 "path to exam-ready", §6
 * goal-gradient). Pure functions: given the exam date, current mastery, and the
 * remaining work, produce the countdown and a realistic daily target so the
 * dashboard can show "X% to exam-ready" and "~N topics/day to stay on track".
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
  /** 0-100 progress toward the exam-ready bar (averageMastery / EXAM_READY_MASTERY). */
  readinessPercent: number;
  examReady: boolean;
  /** Topics still below the exam-ready threshold. */
  topicsRemaining: number;
  countdown: ExamCountdown;
  /** Suggested topics to bring to mastery per day to be ready in time (null if no exam / already ready). */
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
 * matches the ONE readiness number shown across the app (computeReadiness),
 * rather than a second, divergent avg-mastery judgment.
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
 * Build the study plan from aggregates.
 * @param averageMastery 0-100 across all topics
 * @param topicsRemaining topics still below exam-ready
 * @param examDate YYYY-MM-DD or null
 * @param today YYYY-MM-DD
 */
export function buildStudyPlan(
  averageMastery: number,
  topicsRemaining: number,
  examDate: string | null,
  today: string,
): StudyPlan {
  const readinessPercent = Math.max(
    0,
    Math.min(100, Math.round((averageMastery / EXAM_READY_MASTERY) * 100)),
  );
  const examReady = averageMastery >= EXAM_READY_MASTERY;
  const countdown = computeCountdown(examDate, today);

  const topicsPerDay =
    !examReady &&
    countdown.daysUntilExam !== null &&
    countdown.daysUntilExam > 0 &&
    topicsRemaining > 0
      ? Math.ceil(topicsRemaining / countdown.daysUntilExam)
      : null;
  const message = studyPlanMessage(examReady, countdown, topicsPerDay, topicsRemaining);

  return {
    readinessPercent,
    examReady,
    topicsRemaining,
    countdown,
    topicsPerDay,
    message,
  };
}
