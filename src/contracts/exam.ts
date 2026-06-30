import { z } from 'zod';
import { PASS_MARK } from './constants';
import { Uuid } from './entities';

/**
 * Exam simulator contract (CLAUDE.md §5.5). Real format, countdown, question
 * navigator, NO feedback until submit, 65% SOPEEC pass mark. Implemented by
 * module D; the learner never receives answers mid-exam (only PublicQuestion is
 * sent to the client until the attempt is submitted).
 */

export const ExamConfig = z.object({
  courseId: Uuid,
  paperId: Uuid.nullable(),
  questionCount: z.number().int().positive(),
  durationSeconds: z.number().int().positive(),
  passMark: z.number().min(0).max(1).default(PASS_MARK),
});
export type ExamConfig = z.infer<typeof ExamConfig>;

/** One submitted answer; selectedIndex null = left blank. */
export const ExamAnswer = z.object({
  questionId: Uuid,
  selectedIndex: z.number().int().nullable(),
});
export type ExamAnswer = z.infer<typeof ExamAnswer>;

export const ExamSubmission = z.object({
  examAttemptId: Uuid,
  answers: z.array(ExamAnswer),
  durationSeconds: z.number().int().nonnegative(),
});
export type ExamSubmission = z.infer<typeof ExamSubmission>;

export const ExamTopicBreakdown = z.object({
  topicId: Uuid,
  title: z.string(),
  total: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  score: z.number().min(0).max(1),
});
export type ExamTopicBreakdown = z.infer<typeof ExamTopicBreakdown>;

/** Graded result, returned only after submit. */
export const ExamResult = z.object({
  examAttemptId: Uuid,
  total: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  score: z.number().min(0).max(1),
  passMark: z.number().min(0).max(1),
  passed: z.boolean(),
  durationSeconds: z.number().int().nonnegative(),
  breakdown: z.array(ExamTopicBreakdown),
});
export type ExamResult = z.infer<typeof ExamResult>;
