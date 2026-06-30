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
export { streamTutorTurn, isLiveTutorAvailable, toAnthropicMessages } from './service';
export type { TutorTurnContext } from './service';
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
