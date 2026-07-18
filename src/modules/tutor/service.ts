import 'server-only';

import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import type {
  TutorAssessment,
  TutorChatMessage,
  TutorCitation,
  TutorMode,
  TutorRequest,
  TutorStreamEvent,
} from '@/contracts';
import { serverEnv } from '@/lib/env.server';
import {
  buildSystemPrompt,
  type TutorLessonContext,
  type TutorSessionRecap,
  type TutorWeakArea,
} from './prompts';
import type { TutorContext } from './context';
import { parseAssessment, masteryDeltasFor, stripAssessmentTag, ASSESS_PREFIX } from './assessment';
import { runOfflineCoach } from './offline-coach';
import { retrieveCitations } from './rag';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Server-side tutor orchestration (CLAUDE.md §4.3). Streams the live Anthropic
 * path when a key is configured, and falls back to the deterministic offline
 * coach otherwise — both speak the TutorStreamEvent / TutorResponse contract.
 *
 * The Anthropic client is constructed LAZILY inside the handler: with no key the
 * build still succeeds and we route to the offline coach. The model comes from
 * ANTHROPIC_MODEL config (never hardcoded — CLAUDE.md §7).
 */

export interface TutorTurnContext {
  /** Resolved topic key for the offline sample bank (slug-like). */
  topicKey?: string | null;
  /** Pre-computed query embedding for RAG (optional; omitted -> ungrounded). */
  embedding?: number[] | null;
  /** Supabase client for RAG retrieval (optional; omitted -> ungrounded). */
  supabase?: SupabaseClient<Database> | null;
  /** The lesson the learner is on — grounds + calibrates the live tutor. */
  lessonContext?: TutorLessonContext | null;
  /** SERVER-derived weak objectives (spacing cues) — never client-supplied. */
  weakAreas?: TutorWeakArea[] | null;
  /** The PERSISTENT session id the route resolved (session-store). Takes
   *  precedence over the client-echoed request.sessionId in `done` events, so
   *  the thread always converges on its DB-backed session. */
  sessionId?: string | null;
  /** The lesson carry-in — a missed question OR a confused beat (discriminated
   *  union, context.ts). ROUTE-VALIDATED before it may enter the system prompt. */
  context?: TutorContext | null;
  /** Continuity recap for a resumed session — server-derived only. */
  sessionRecap?: TutorSessionRecap | null;
}

/**
 * How much history reaches the MODEL per turn (the storage cap is 40 in
 * session-store; the wire cap is 40 in the TutorRequest contract). Twelve
 * exchanges is plenty of continuity without paying for a runaway context.
 */
export const MODEL_HISTORY_MESSAGE_LIMIT = 24;

/** Is the live Anthropic path available? (key present) */
export function isLiveTutorAvailable(): boolean {
  return Boolean(serverEnv.ANTHROPIC_API_KEY && serverEnv.ANTHROPIC_API_KEY.length > 0);
}

/**
 * Floor for the per-turn output cap. env.server.ts defaults TUTOR_MAX_TOKENS to
 * 1024, which hard-truncated the Chief mid-sentence on any real worked example
 * (audit: a reply ending "…Once we've"). TUTOR_MAX_TOKENS stays the knob for
 * RAISING the cap; this floor guarantees a turn always has room to finish a
 * step-by-step walk-through.
 *
 * Raised 4096 -> 8192 for the Sonnet-5 move. Under adaptive thinking, thinking
 * tokens share this max_tokens budget with the visible answer, so a floor tuned
 * for a no-thinking model would now truncate a normal reply (the model would
 * spend part of the budget reasoning, then run out mid-explanation and fire the
 * truncation notice on an otherwise ordinary answer). 8192 leaves comfortable
 * room for an adaptive-thinking pass PLUS a full four-part worked explanation.
 * Cost is bounded by the per-tier daily message cap (turns, not tokens), so a
 * larger per-turn ceiling does not open a cost hole. Streaming is already in use
 * (required for large max_tokens to avoid SDK HTTP timeouts).
 */
const TUTOR_MAX_TOKENS_FLOOR = 8192;

/**
 * Appended as a final token when the model stopped at max_tokens, so a chopped
 * answer is never presented as a finished one. Plain text through the normal
 * token channel — no contract change; renders italic via the bubble's inline-md.
 */
export const TUTOR_TRUNCATION_NOTICE =
  '\n\n*The Chief got cut off mid-answer — say "continue" and he\'ll pick up right where he stopped.*';

/** Map our chat history (system/user/assistant) to Anthropic message params. */
export function toAnthropicMessages(
  history: TutorChatMessage[],
  latest: string,
): Anthropic.MessageParam[] {
  const prior: Anthropic.MessageParam[] = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }));
  return [...prior, { role: 'user', content: latest }];
}

/**
 * Run a tutor turn and yield SSE-shaped events. Always emits a `mode` event
 * first, a terminal `done` (or `error`) event last, and never throws — failures
 * become a retryable `error` event so the UI can degrade gracefully.
 */
export async function* streamTutorTurn(
  request: TutorRequest,
  context: TutorTurnContext = {},
): AsyncGenerator<TutorStreamEvent> {
  // Precedence: the route's DB-backed session > the client's echoed id > a
  // fresh ephemeral id (memory unavailable — the turn still works, unremembered).
  const sessionId = context.sessionId ?? request.sessionId ?? randomUUID();
  const topicKey = context.topicKey ?? null;

  // ---- Offline coach path (no key) ----
  if (!isLiveTutorAvailable()) {
    yield { type: 'mode', value: 'offline_coach' };
    const response = runOfflineCoach({
      sessionId,
      message: request.message,
      history: request.history,
      topicKey,
      topicId: request.topicId,
    });
    yield { type: 'token', value: stripAssessmentTag(response.content) };
    if (response.assessment) {
      yield { type: 'assessment', value: response.assessment };
    }
    for (const delta of response.masteryDeltas) {
      // MasteryDelta is surfaced via the assessment event consumer; the route
      // aggregates deltas from the final response. Citations: none offline.
      void delta;
    }
    yield { type: 'done', sessionId, tokensUsed: 0, inputTokens: 0, outputTokens: 0 };
    return;
  }

  // ---- Live Anthropic path ----
  yield { type: 'mode', value: 'live' };

  // RAG grounding (best-effort; never blocks the turn).
  let citations: TutorCitation[] = [];
  if (context.supabase) {
    citations = await retrieveCitations(context.supabase, {
      embedding: context.embedding,
      topicId: request.topicId,
      courseId: request.courseId,
    });
  }
  for (const citation of citations) {
    yield { type: 'citation', value: citation };
  }

  const system = buildSystemPrompt(
    citations,
    context.lessonContext,
    context.weakAreas,
    context.context,
    context.sessionRecap,
  );
  // Cap what the model sees: resumed threads can carry the full 40-message wire
  // history, but the last ~12 exchanges are plenty of context per turn.
  const messages = toAnthropicMessages(
    request.history.slice(-MODEL_HISTORY_MESSAGE_LIMIT),
    request.message,
  );

  let raw = '';
  let tokensUsed = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    // Lazy client construction — only reached when a key exists.
    const client = new Anthropic({ apiKey: serverEnv.ANTHROPIC_API_KEY });

    // Sonnet-5 request shape (ANTHROPIC_MODEL, set by config — never hardcoded):
    //  - NO temperature/top_p/top_k. Sonnet 5 (like the Opus 4.7/4.8 family)
    //    400s on any sampling parameter, so none are set here.
    //  - thinking: { type: 'adaptive' } — the only supported on-mode. Adaptive
    //    thinking calibrates reasoning depth to the question; for a tutor whose
    //    entire job is explanation quality, that reasoning is exactly what makes
    //    a good explanation. Thinking blocks stream with empty text under the
    //    default display ('omitted'), and the stream loop below only emits
    //    text_delta, so no empty thinking block ever leaks into the chat.
    //  - output_config.effort: 'high' — explanation quality is the whole product;
    //    'high' is the right ceiling for a teaching turn (max would trade latency
    //    for little gain on a single explanation). 'high' is also the default,
    //    but it is set explicitly so the intent is legible.
    // Both fields are natively typed by @anthropic-ai/sdk (thinking:
    // ThinkingConfigParam, output_config: OutputConfig) — no cast is needed, so
    // the compiler now verifies the request shape reaches the wire intact.
    const streamParams: Anthropic.MessageStreamParams = {
      model: serverEnv.ANTHROPIC_MODEL,
      max_tokens: Math.max(serverEnv.TUTOR_MAX_TOKENS, TUTOR_MAX_TOKENS_FLOOR),
      system,
      messages,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'high' },
    };
    const stream = client.messages.stream(streamParams);

    // Stream tokens but NEVER let the trailing [[ASSESS:...]] control tag reach the
    // UI: hold back any tail that could begin the marker, and cut at it once seen.
    let emitted = 0;
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        raw += event.delta.text;
        const mi = raw.indexOf(ASSESS_PREFIX);
        const safeEnd = mi >= 0 ? mi : Math.max(emitted, raw.length - (ASSESS_PREFIX.length - 1));
        if (safeEnd > emitted) {
          yield { type: 'token', value: raw.slice(emitted, safeEnd) };
          emitted = safeEnd;
        }
      }
    }
    {
      const mi = raw.indexOf(ASSESS_PREFIX);
      const finalEnd = mi >= 0 ? mi : raw.length;
      if (finalEnd > emitted) yield { type: 'token', value: raw.slice(emitted, finalEnd) };
    }

    const finalMessage = await stream.finalMessage();
    inputTokens = finalMessage.usage.input_tokens;
    outputTokens = finalMessage.usage.output_tokens;
    tokensUsed = inputTokens + outputTokens;
    // The model hit the output cap: the reply stopped mid-thought. Never
    // present that as a finished answer — append an honest, visible hint the
    // learner can act on ("continue" resumes from the conversation history).
    // Emitted OUTSIDE `raw` so assessment parsing never sees it.
    if (finalMessage.stop_reason === 'max_tokens') {
      yield { type: 'token', value: TUTOR_TRUNCATION_NOTICE };
    }
  } catch {
    // Live path failed mid-turn (network, rate limit, etc.). Tell the UI it can
    // retry; the client may then switch to the offline coach.
    yield {
      type: 'error',
      message: 'The live instructor is unavailable right now. You can retry or switch to offline practice.',
      retryable: true,
    };
    return;
  }

  // Parse the trailing assessment tag and emit assessment (deltas are derived
  // from it via the shared pipeline; the route persists them).
  const { assessment } = parseAssessment(raw);
  if (assessment) {
    yield { type: 'assessment', value: assessment };
    // masteryDeltasFor encodes the same pipeline the offline coach uses.
    void masteryDeltasFor(assessment, request.topicId);
  }

  yield { type: 'done', sessionId, tokensUsed, inputTokens, outputTokens };
}

/** One completed exchange, as observed by the SERVER while streaming — the
 *  only transcript session memory ever persists (never the client's copy). */
export interface CompletedTutorExchange {
  userMessage: string;
  /** Concatenation of every streamed token — exactly what the learner saw
   *  (assessment tag already stripped; truncation notice included when shown). */
  assistantText: string;
  assessment: TutorAssessment | null;
  tokensUsed: number;
  mode: TutorMode;
}

/**
 * streamTutorTurn with WRITE-BEHIND session persistence. Yields the exact same
 * event stream; when — and only when — the turn COMPLETES (a `done` event with
 * assistant text), `persist` is invoked with the server-observed exchange.
 *
 * Guarantees:
 *  - an errored/aborted turn is never persisted (nothing worth resuming into);
 *  - a failing `persist` never surfaces into the stream (fire-and-forget);
 *  - persistence runs AFTER the final frame, so it adds zero latency to tokens.
 */
export async function* streamTutorTurnWithPersistence(
  request: TutorRequest,
  context: TutorTurnContext,
  persist: (exchange: CompletedTutorExchange) => Promise<void>,
): AsyncGenerator<TutorStreamEvent> {
  let assistantText = '';
  let assessment: TutorAssessment | null = null;
  let mode: TutorMode = 'live';
  let tokensUsed = 0;
  let completed = false;

  for await (const event of streamTutorTurn(request, context)) {
    switch (event.type) {
      case 'token':
        assistantText += event.value;
        break;
      case 'assessment':
        assessment = event.value;
        break;
      case 'mode':
        mode = event.value;
        break;
      case 'done':
        completed = true;
        tokensUsed = event.tokensUsed;
        break;
      default:
        break;
    }
    yield event;
  }

  if (completed && assistantText.length > 0) {
    try {
      await persist({ userMessage: request.message, assistantText, assessment, tokensUsed, mode });
    } catch {
      // Fire-and-forget by contract: a failed persist never breaks the chat.
    }
  }
}
