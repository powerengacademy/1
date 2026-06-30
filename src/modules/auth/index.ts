/**
 * @module modules/auth
 * Auth, accounts, profiles, and onboarding + diagnostic placement (CLAUDE.md
 * Agent B). Server helpers (requireUser/getProfile) are the contract other
 * server code consumes; pure logic (diagnostic scoring, mappers, schemas) is
 * unit-tested. Server actions handle all mutations via the RLS server client.
 */
export { getUser, requireUser, getProfile, requireProfile } from './helpers';
export { rowToProfile, isOnboarded } from './mappers';
export {
  DIAGNOSTIC_QUESTIONS,
  CLASS_LEVEL_LABELS,
  scoreDiagnostic,
  isCorrect,
  diagnosticTopicSlugs,
  type DiagnosticQuestion,
  type DiagnosticAnswer,
  type TopicBaseline,
} from './diagnostic';
export {
  loginSchema,
  signupSchema,
  magicLinkSchema,
  classStepSchema,
  updateProfileSchema,
  type LoginInput,
  type SignupInput,
  type MagicLinkInput,
  type ClassStepInput,
  type UpdateProfileInput,
} from './schemas';
export {
  resolveJourneyStep,
  JOURNEY_ROUTE,
  type JourneyStep,
  type JourneyState,
  type JourneyResolution,
} from './journey';
