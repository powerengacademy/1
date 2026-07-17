import { z } from 'zod';
import {
  ExamAnswer,
  ExamTopicBreakdown,
  PASS_MARK,
  type ExamResult,
  type PublicQuestion,
  type Question,
} from '@/contracts';
import { toPublicQuestion } from '@/modules/practice';

/**
 * @module modules/learning/exam-replay
 * Rebuild a graded sitting's verdict + answer review from what the server
 * PERSISTED (exam_attempts stores `answers` and `breakdown`), joined against the
 * trusted question bank. This is what makes /exam/attempts/[id] possible: before
 * it, the whole post-submit review lived only in client state — one refresh from
 * loss.
 *
 * Pure — the page loads the row + bank; this joins them. The rebuilt shapes are
 * exactly what the live runner's <ExamResults> takes, so replay and live render
 * through the SAME component (same wrong-first review, same option-shuffle seed
 * `${questionId}:${attemptId}`, same verdict) instead of a duplicate surface.
 */

const StoredAnswers = z.array(ExamAnswer);
const StoredBreakdown = z.array(ExamTopicBreakdown);

/** The exam_attempts columns replay needs (camelCase; jsonb left unknown). */
export interface StoredExamAttempt {
  id: string;
  totalQuestions: number;
  correctCount: number;
  score: number | null;
  passMark: number | null;
  passed: boolean | null;
  durationSeconds: number | null;
  /** jsonb — ExamAnswer[] as persisted by persistExamSubmission. */
  answers: unknown;
  /** jsonb — ExamTopicBreakdown[] as persisted by persistExamSubmission. */
  breakdown: unknown;
}

export interface ExamReplay {
  /** The graded result rebuilt from the row's trusted scalar columns. */
  result: ExamResult;
  /** Resolved questions in the order they were sat (answer-stripped). */
  questions: PublicQuestion[];
  /** questionId → selected ORIGINAL option index (blanks omitted). */
  answers: Record<string, number>;
  answerKey: Record<string, number>;
  explanations: Record<string, string>;
  /** Stored answers whose question no longer resolves in the served bank
   *  (retired/unpublished since the sitting) — render the rest with a note. */
  unresolvedCount: number;
}

/**
 * Join a stored attempt against the trusted bank. Never throws: unparseable
 * jsonb degrades to an empty review (the scalar verdict still renders), and
 * retired questions are counted, not fatal.
 */
export function rebuildExamReplay(row: StoredExamAttempt, bank: Question[]): ExamReplay {
  const parsed = StoredAnswers.safeParse(row.answers);
  const stored = parsed.success ? parsed.data : [];
  const byId = new Map(bank.map((q) => [q.id, q]));

  const questions: PublicQuestion[] = [];
  const answers: Record<string, number> = {};
  const answerKey: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  const seen = new Set<string>();
  let unresolvedCount = 0;

  for (const a of stored) {
    if (seen.has(a.questionId)) continue; // defensive: one review card per question
    seen.add(a.questionId);
    const q = byId.get(a.questionId);
    if (!q) {
      unresolvedCount += 1;
      continue;
    }
    questions.push(toPublicQuestion(q));
    answerKey[q.id] = q.answerIndex;
    explanations[q.id] = q.explanation;
    if (a.selectedIndex !== null) answers[q.id] = a.selectedIndex;
  }

  const total = row.totalQuestions > 0 ? row.totalQuestions : stored.length;
  const passMark = row.passMark ?? PASS_MARK;
  const score = row.score ?? (total > 0 ? row.correctCount / total : 0);
  const parsedBreakdown = StoredBreakdown.safeParse(row.breakdown);

  const result: ExamResult = {
    examAttemptId: row.id,
    total,
    correct: row.correctCount,
    score,
    passMark,
    passed: row.passed ?? score >= passMark,
    durationSeconds: row.durationSeconds ?? 0,
    breakdown: parsedBreakdown.success ? parsedBreakdown.data : [],
  };

  return { result, questions, answers, answerKey, explanations, unresolvedCount };
}
