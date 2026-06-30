/**
 * @module modules/dashboard (Agent E)
 * Mastery dashboard, learning analytics, streaks, study plan, and the flow engine
 * ("next best action", CLAUDE.md §6). Pure logic is unit-tested; the server data
 * boundary builds `LearnerState` from typed RLS queries. Imports shared shapes
 * from `@/contracts` and primitives from `@/components/ui` only.
 */
export { resolveNextAction, isExamSoon, EXAM_SOON_DAYS } from './resolver';
export {
  joinTopicMastery,
  summarizeMastery,
  weakestFirst,
  type TopicMastery,
  type MasterySummary,
} from './mastery';
export { computeStreak, dayDiff, type StreakInfo } from './streak';
export {
  buildStudyPlan,
  computeCountdown,
  type StudyPlan,
  type ExamCountdown,
} from './study-plan';
export { getDashboardData, todayIso, type DashboardData } from './data';
