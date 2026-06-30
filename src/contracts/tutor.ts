import { z } from 'zod';
import { TutorAssessment, TutorMode, TutorRole } from './enums';
import { Uuid } from './entities';

/**
 * instructor service contract (CLAUDE.md §4). Server-side only; keys never
 * reach the client. Implemented by module Tutor (Phase 3). The chat UI (module A)
 * and the deterministic offline coach both speak this contract so either engine
 * can drive the same surface (§4.5).
 */

export const TutorChatMessage = z.object({
  role: TutorRole,
  content: z.string().max(8000),
});
export type TutorChatMessage = z.infer<typeof TutorChatMessage>;

/** Client -> server tutor turn. */
export const TutorRequest = z.object({
  sessionId: Uuid.nullable(),
  courseId: Uuid.nullable(),
  topicId: Uuid.nullable(),
  // Bounded so a single turn cannot run up token cost (the daily cap counts turns, not
  // tokens): a 4k-char message + at most 40 history messages of 8k chars each.
  message: z.string().min(1).max(4000),
  history: z.array(TutorChatMessage).max(40).default([]),
});
export type TutorRequest = z.infer<typeof TutorRequest>;

/** A grounding citation into the verified knowledge base (§4.2). */
export const TutorCitation = z.object({
  kbChunkId: Uuid,
  title: z.string().nullable(),
  snippet: z.string(),
});
export type TutorCitation = z.infer<typeof TutorCitation>;

/** A per-topic mastery nudge emitted from the tutor's formative assessment. */
export const MasteryDelta = z.object({
  topicId: Uuid,
  delta: z.number(),
});
export type MasteryDelta = z.infer<typeof MasteryDelta>;

/** Streaming event protocol (SSE). The UI renders tokens as they arrive. */
export const TutorStreamEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('token'), value: z.string() }),
  z.object({ type: z.literal('assessment'), value: TutorAssessment }),
  z.object({ type: z.literal('citation'), value: TutorCitation }),
  z.object({ type: z.literal('mode'), value: TutorMode }),
  z.object({
    type: z.literal('done'),
    sessionId: Uuid,
    tokensUsed: z.number().int(),
    // Optional input/output split for server-side cost metering (UI ignores them).
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
  }),
  z.object({ type: z.literal('error'), message: z.string(), retryable: z.boolean() }),
  /** Emitted at the start of each turn so the UI can display remaining quota. */
  z.object({ type: z.literal('quota'), used: z.number().int(), cap: z.number().int() }),
]);
export type TutorStreamEvent = z.infer<typeof TutorStreamEvent>;

/** Non-streaming aggregate response shape (e.g. offline coach, tests). */
export const TutorResponse = z.object({
  sessionId: Uuid,
  content: z.string(),
  assessment: TutorAssessment.nullable(),
  citations: z.array(TutorCitation).default([]),
  masteryDeltas: z.array(MasteryDelta).default([]),
  mode: TutorMode,
  tokensUsed: z.number().int().nonnegative(),
});
export type TutorResponse = z.infer<typeof TutorResponse>;

/** Partial update merged into the persisted learner model after a turn (§4.1). */
export const LearnerModelUpdate = z.object({
  misconceptions: z.array(z.string()).optional(),
  errorPatterns: z.array(z.string()).optional(),
  strengths: z.array(z.string()).optional(),
  pace: z.string().nullable().optional(),
  affect: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
});
export type LearnerModelUpdate = z.infer<typeof LearnerModelUpdate>;
