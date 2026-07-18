import 'server-only';

import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import type {
  TutorChatMessage,
  TutorCitation,
  TutorRequest,
  TutorStreamEvent,
} from '@/contracts';
import { serverEnv } from '@/lib/env.server';
import { buildSystemPrompt, type TutorLessonContext, type TutorWeakArea } from './prompts';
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
}

/** Is the live Anthropic path available? (key present) */
export function isLiveTutorAvailable(): boolean {
  return Boolean(serverEnv.ANTHROPIC_API_KEY && serverEnv.ANTHROPIC_API_KEY.length > 0);
}

/**
 * Floor for the per-turn output cap. env.server.ts defaults TUTOR_MAX_TOKENS to
 * 1024, which hard-truncated the Chief mid-sentence on any real worked example
 * (audit: a reply ending "…Once we've"). TUTOR_MAX_TOKENS stays the knob for
 * RAISING the cap; this floor guarantees a turn always has room to finish a
 * step-by-step walk-through. Cost is bounded by the per-tier daily message cap
 * (turns, not tokens), so a larger per-turn ceiling does not open a cost hole.
 */
const TUTOR_MAX_TOKENS_FLOOR = 4096;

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
  const sessionId = request.sessionId ?? randomUUID();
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

  const system = buildSystemPrompt(citations, context.lessonContext, context.weakAreas);
  const messages = toAnthropicMessages(request.history, request.message);

  let raw = '';
  let tokensUsed = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    // Lazy client construction — only reached when a key exists.
    const client = new Anthropic({ apiKey: serverEnv.ANTHROPIC_API_KEY });

    const stream = client.messages.stream({
      model: serverEnv.ANTHROPIC_MODEL,
      max_tokens: Math.max(serverEnv.TUTOR_MAX_TOKENS, TUTOR_MAX_TOKENS_FLOOR),
      system,
      messages,
    });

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
