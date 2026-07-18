/**
 * @module modules/learning
 * The orchestration layer (CLAUDE.md §6) — it does NOT rebuild practice/exam/SRS/
 * tutor/mastery/streaks; it sequences and personalizes them into one adaptive,
 * per-class teaching journey. This index exports ONLY the pure brain (no I/O), so
 * it is safe to import anywhere. Server data wiring lives in ./data (server-only)
 * and is imported directly by server components/routes.
 */
export {
  READINESS_TARGET,
  SOLID_MASTERY,
  MIN_SAMPLE,
  classifyObjective,
  needsWork,
  effectiveMastery,
  type Band,
} from './bands';
export {
  resolveContentGate,
  servableQuestionFilter,
  servableLessonStatuses,
  type ContentGate,
  type ServableFilter,
} from './content-gate';
export {
  EXAM_WEIGHTINGS,
  paperWeighting,
  sectionWeightFraction,
  sectionKeyFromTitle,
  type PaperWeighting,
  type WeightConfidence,
} from './weightings';
export {
  buildLearningPath,
  type LearningPath,
  type SectionNode,
  type ObjectiveNode,
  type SectionInput,
  type ObjectiveInput,
  type BuildPathInput,
  type ResumePointer,
  type PathStep,
  type StepKind,
  type NodeStatus,
} from './path';
export { displayNodeState, NODE_STATE_LABEL, type NodeState } from './node-state';
export {
  computeReadiness,
  MOCK_PASS_THRESHOLD,
  REQUIRED_MOCKS,
  type Readiness,
  type ReadinessInput,
  type ReadinessObjective,
  type MockRecord,
  type ObjectiveGap,
  type PaperReadiness,
} from './readiness';
export {
  planTodaySession,
  planWeek,
  composeQuickSession,
  remediationFor,
  SESSION_BUDGET_MIN,
  REVIEW_CARD_CAP,
  MOCK_SHIFT_DAYS,
  QUICK_SESSION_BUDGET_MIN,
  QUICK_REVIEW_CAP,
  QUICK_DRILL_SIZE,
  type CoachInput,
  type CoachObjective,
  type SessionPlan,
  type QuickSessionPlan,
  type SessionItem,
  type SessionItemType,
  type WeeklyPlan,
  type Remediation,
} from './coach';
export {
  shuffle,
  allocateByWeight,
  sampleSpread,
  assembleChapterExam,
  assembleMockExam,
  type Rng,
  type WeightItem,
  type MockSectionPool,
  type MockAssembly,
} from './exam-assembly';
