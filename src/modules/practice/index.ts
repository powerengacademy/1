/**
 * @module modules/practice
 * Adaptive practice engine + timed exam simulator + SM-2 spaced-repetition
 * review (CLAUDE.md §5.4–§5.6, ARCHITECTURE.md module D). Pure domain logic
 * honoring the shared contracts (`SrsScheduler`, `ExamResult`, `PublicQuestion`,
 * `PASS_MARK`); UI lives under src/app/(app)/{practice,exam,review}.
 */
export { nextEase, scheduleSrsReview } from './srs/scheduler';
export { gradeExam, toPublicQuestion, toPublicQuestions } from './exam/grade';
export type { GradeExamOptions } from './exam/grade';
export {
  selectNextQuestion,
  orderByZpd,
  targetDifficulty,
} from './adaptive/select';
export type { SelectQuestionInput } from './adaptive/select';
export { updateMastery } from './adaptive/mastery';
export type { MasteryUpdateInput, MasteryUpdateResult } from './adaptive/mastery';
export { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from './sample-bank';
