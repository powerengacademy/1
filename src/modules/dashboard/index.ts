/**
 * @module modules/dashboard (Agent E)
 * Mastery dashboard, learning analytics, streaks, and study-plan pacing. Pure
 * logic is unit-tested; the server data boundary builds `LearnerState` from typed
 * RLS queries. Imports shared shapes from `@/contracts` and primitives from
 * `@/components/ui` only.
 *
 * The old dashboard "next best action" resolver (resolver.ts) was DELETED (audit
 * C3b) — it was computed but never rendered, and its avg>=80 branch would have
 * contradicted the canonical readiness. The LIVE flow lives in
 * modules/learning/coach.ts (planTodaySession) + control-band.ts.
 */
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
export { getDashboardData, type DashboardData } from './data';
