import { PASS_MARK } from '@/contracts';
import type {
  ExamAnswer,
  ExamResult,
  ExamSubmission,
  ExamTopicBreakdown,
  PublicQuestion,
  Question,
} from '@/contracts';

/**
 * Exam grading + question-stripping (CLAUDE.md §5.5, ARCHITECTURE.md §6).
 *
 * The learner only ever receives `PublicQuestion` (answer + explanation stripped)
 * until the attempt is submitted — there is NO feedback until submit. Grading
 * runs against the full `Question` set (server-side / trusted) and produces an
 * `ExamResult` with a per-topic breakdown and `passed = score >= passMark`
 * (default 65%).
 */

/** Strip a full Question down to the learner-facing PublicQuestion (no leak). */
export function toPublicQuestion(q: Question): PublicQuestion {
  // Omit the answer/explanation/authoring fields. Listed explicitly so a new
  // sensitive Question field can never silently leak through a spread.
  const {
    answerIndex: _answerIndex,
    explanation: _explanation,
    verifiedBy: _verifiedBy,
    authorId: _authorId,
    ...pub
  } = q;
  void _answerIndex;
  void _explanation;
  void _verifiedBy;
  void _authorId;
  return pub;
}

export function toPublicQuestions(questions: Question[]): PublicQuestion[] {
  return questions.map(toPublicQuestion);
}

/** A blank answer (selectedIndex null) is always incorrect, never the answer. */
function isAnswerCorrect(question: Question, answer: ExamAnswer | undefined): boolean {
  if (!answer || answer.selectedIndex === null) return false;
  return answer.selectedIndex === question.answerIndex;
}

export interface GradeExamOptions {
  /** Override the pass mark (defaults to the question set / PASS_MARK). */
  passMark?: number;
  /**
   * Topic titles for the breakdown. Falls back to the topicId when a title is
   * not provided (the catalog module owns titles; practice grades by id).
   */
  topicTitles?: Record<string, string>;
}

/**
 * Grade a submitted exam. Pure: given the trusted questions and the submission,
 * compute the score, pass/fail, and per-topic breakdown.
 *
 * Every served question is counted in `total` even if left blank, so the score
 * reflects the real exam denominator (blanks count against the learner).
 */
export function gradeExam(
  questions: Question[],
  submission: ExamSubmission,
  options: GradeExamOptions = {},
): ExamResult {
  const passMark = options.passMark ?? PASS_MARK;
  const titles = options.topicTitles ?? {};

  const answersByQuestion = new Map<string, ExamAnswer>();
  for (const a of submission.answers) answersByQuestion.set(a.questionId, a);

  type TopicAcc = { total: number; correct: number };
  const byTopic = new Map<string, TopicAcc>();

  let correct = 0;
  for (const q of questions) {
    const ok = isAnswerCorrect(q, answersByQuestion.get(q.id));
    if (ok) correct += 1;

    const acc = byTopic.get(q.topicId) ?? { total: 0, correct: 0 };
    acc.total += 1;
    if (ok) acc.correct += 1;
    byTopic.set(q.topicId, acc);
  }

  const total = questions.length;
  const score = total > 0 ? correct / total : 0;

  const breakdown: ExamTopicBreakdown[] = Array.from(byTopic.entries()).map(
    ([topicId, acc]) => ({
      topicId,
      title: titles[topicId] ?? topicId,
      total: acc.total,
      correct: acc.correct,
      score: acc.total > 0 ? acc.correct / acc.total : 0,
    }),
  );

  return {
    examAttemptId: submission.examAttemptId,
    total,
    correct,
    score,
    passMark,
    passed: score >= passMark,
    durationSeconds: submission.durationSeconds,
    breakdown,
  };
}
