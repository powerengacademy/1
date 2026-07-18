/**
 * @module modules/tutor
 * Server-only instructor service (CLAUDE.md §4). Implements the tutor contract
 * against TutorRequest -> TutorStreamEvent / TutorResponse:
 *  - live Anthropic streaming (model from ANTHROPIC_MODEL config, key server-only),
 *  - RAG grounding via the match_kb_chunks RPC,
 *  - a deterministic offline coach fallback that works with NO keys,
 *  - the assessment -> MasteryDelta pipeline,
 *  - a system prompt with hard safety guardrails.
 */
export {
  streamTutorTurn,
  streamTutorTurnWithPersistence,
  isLiveTutorAvailable,
  toAnthropicMessages,
  MODEL_HISTORY_MESSAGE_LIMIT,
} from './service';
export type { TutorTurnContext, CompletedTutorExchange } from './service';
export {
  resolveSessionForTurn,
  persistTutorExchange,
  loadActiveSession,
  SESSION_MESSAGE_CAP,
  SESSION_REUSE_WINDOW_DAYS,
  RESUME_MESSAGE_LIMIT,
} from './session-store';
export type {
  ActiveTutorSession,
  ResolvedTutorSession,
  PersistedTutorMessage,
} from './session-store';
export {
  TutorMissedQuestionContext,
  TutorConfusedBeatContext,
  TutorContext,
  MISSED_QUESTION_CAPS,
  CONFUSED_BEAT_CAPS,
  clampMissedQuestionContext,
  clampConfusedBeatContext,
  clampTutorContext,
} from './context';
export { parseAssessment, masteryDeltasFor, ASSESSMENT_DELTA } from './assessment';
export {
  runOfflineCoach,
  gradeAnswer,
  pickQuestion,
  formatQuestion,
  optionLetter,
  SAMPLE_BANK,
} from './offline-coach';
export type { SampleQuestion } from './offline-coach';
export { retrieveCitations } from './rag';
export { buildSystemPrompt } from './prompts';
