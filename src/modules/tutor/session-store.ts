import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import type { TutorAssessment, TutorMode } from '@/contracts';

/**
 * @module modules/tutor/session-store
 * Tutor-session memory (the "Chief has amnesia" fix). Persists each completed
 * exchange into the tutor_sessions / tutor_messages tables that migration 0007
 * created (and nothing was writing to), so closing the sheet no longer destroys
 * the thread.
 *
 * Contract:
 *  - ONE active session per (user, topic): the newest session within the 7-day
 *    reuse window is resumed; older ones are left behind and a fresh row starts.
 *  - Write-behind, SERVER-side only: the api route persists the user message +
 *    the FINAL streamed assistant text after a completed turn — never the
 *    client's transcript.
 *  - Fire-and-forget: every function here swallows failures into a null/void
 *    result. A failed persist or resolve NEVER breaks the chat — the turn just
 *    runs ephemeral (exactly the pre-memory behavior).
 *  - Capped: a session keeps its most recent SESSION_MESSAGE_CAP messages;
 *    resume loads at most RESUME_MESSAGE_LIMIT of them.
 *
 * RLS: tutor_sessions/tutor_messages have owner-only policies (0012), so the
 * request-bound client (the user's own JWT) is the right writer — no service
 * role involved, and a forged session id simply reads/writes nothing.
 */

type Supabase = SupabaseClient<Database>;

/** Reuse an existing (user, topic) session only if touched within this window. */
export const SESSION_REUSE_WINDOW_DAYS = 7;

/** A session stores at most this many messages; older ones are trimmed. */
export const SESSION_MESSAGE_CAP = 40;

/** Resume-on-open loads (and renders) at most this many recent messages. */
export const RESUME_MESSAGE_LIMIT = 24;

/** One persisted conversational turn (system rows are never returned). */
export interface PersistedTutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** What the resume-on-open surface gets back. */
export interface ActiveTutorSession {
  sessionId: string;
  messages: PersistedTutorMessage[];
}

/** The session a turn will persist into, resolved BEFORE streaming. */
export interface ResolvedTutorSession {
  sessionId: string;
  /** True when the row pre-existed this turn AND already holds messages —
   *  i.e. the model should get a continuity recap. */
  resumed: boolean;
  /** message_count at resolution time (pre-turn). */
  messageCount: number;
  /** tokens_used at resolution time (pre-turn). */
  tokensUsed: number;
  /** Incorrect [[ASSESS]] verdicts recorded in this session so far (recap fuel). */
  missedCount: number;
}

function reuseCutoffIso(now: number = Date.now()): string {
  return new Date(now - SESSION_REUSE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** Count the learner's misses in a session — the recap's only derived stat. */
async function countMissed(supabase: Supabase, sessionId: string): Promise<number> {
  const { count, error } = await supabase
    .from('tutor_messages')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)
    .eq('assessment', 'incorrect');
  if (error) return 0;
  return count ?? 0;
}

/**
 * Resolve the persistent session this turn belongs to. Order:
 *  1. the thread's own sessionId (echoed by the client from a prior `done`
 *     event) — trusted only after an OWNER-scoped read confirms it exists;
 *  2. the newest (user, topic) session inside the reuse window;
 *  3. a fresh row.
 * Returns null on any failure — the turn then runs ephemeral.
 */
export async function resolveSessionForTurn(
  supabase: Supabase,
  args: {
    userId: string;
    topicId: string | null;
    courseId: string | null;
    clientSessionId: string | null;
    mode: TutorMode;
    title?: string | null;
  },
): Promise<ResolvedTutorSession | null> {
  try {
    // 1) Mid-thread continuation: the client echoes the sessionId the server
    // handed it. The read runs under the user's JWT, so a foreign/forged id
    // returns nothing and we fall through (an ephemeral randomUUID from a
    // failed earlier resolve also lands here — harmlessly).
    if (args.clientSessionId) {
      const { data } = await supabase
        .from('tutor_sessions')
        .select('id, message_count, tokens_used')
        .eq('id', args.clientSessionId)
        .eq('user_id', args.userId)
        .maybeSingle();
      if (data) {
        return {
          sessionId: data.id,
          resumed: data.message_count > 0,
          messageCount: data.message_count,
          tokensUsed: data.tokens_used,
          missedCount: data.message_count > 0 ? await countMissed(supabase, data.id) : 0,
        };
      }
    }

    // 2) One active session per (user, topic): newest within the reuse window.
    let query = supabase
      .from('tutor_sessions')
      .select('id, message_count, tokens_used')
      .eq('user_id', args.userId)
      .gte('updated_at', reuseCutoffIso())
      .order('updated_at', { ascending: false })
      .limit(1);
    query = args.topicId === null ? query.is('topic_id', null) : query.eq('topic_id', args.topicId);
    const { data: found, error: findError } = await query.maybeSingle();
    if (findError) throw findError;
    if (found) {
      return {
        sessionId: found.id,
        resumed: found.message_count > 0,
        messageCount: found.message_count,
        tokensUsed: found.tokens_used,
        missedCount: found.message_count > 0 ? await countMissed(supabase, found.id) : 0,
      };
    }

    // 3) Fresh session for this (user, topic).
    const { data: created, error: insertError } = await supabase
      .from('tutor_sessions')
      .insert({
        user_id: args.userId,
        topic_id: args.topicId,
        course_id: args.courseId,
        mode: args.mode,
        title: args.title ?? null,
      })
      .select('id')
      .single();
    if (insertError) throw insertError;
    return {
      sessionId: created.id,
      resumed: false,
      messageCount: 0,
      tokensUsed: 0,
      missedCount: 0,
    };
  } catch {
    // Best-effort by contract: memory failing must never block the turn.
    return null;
  }
}

/**
 * Append one COMPLETED exchange (server-observed user message + final streamed
 * assistant text) to the session, bump the session counters, and trim the
 * session back to SESSION_MESSAGE_CAP. Throws on failure — the caller treats
 * persistence as fire-and-forget and swallows/reports it.
 */
export async function persistTutorExchange(
  supabase: Supabase,
  args: {
    session: ResolvedTutorSession;
    userMessage: string;
    assistantText: string;
    assessment: TutorAssessment | null;
    tokensUsed: number;
    mode: TutorMode;
  },
): Promise<void> {
  const { session } = args;
  // Explicit timestamps 1ms apart: both rows land in one insert, and reads
  // order by created_at — the user turn must sort before the reply.
  const now = Date.now();
  const { error: messageError } = await supabase.from('tutor_messages').insert([
    {
      session_id: session.sessionId,
      role: 'user',
      content: args.userMessage.slice(0, 8000),
      created_at: new Date(now).toISOString(),
    },
    {
      session_id: session.sessionId,
      role: 'assistant',
      content: args.assistantText.slice(0, 16000),
      assessment: args.assessment,
      tokens: args.tokensUsed > 0 ? args.tokensUsed : null,
      created_at: new Date(now + 1).toISOString(),
    },
  ]);
  if (messageError) throw messageError;

  const newCount = session.messageCount + 2;

  // Cap the stored thread: drop the oldest rows beyond SESSION_MESSAGE_CAP.
  if (newCount > SESSION_MESSAGE_CAP) {
    const overflow = newCount - SESSION_MESSAGE_CAP;
    const { data: stale, error: staleError } = await supabase
      .from('tutor_messages')
      .select('id')
      .eq('session_id', session.sessionId)
      .order('created_at', { ascending: true })
      .limit(overflow);
    if (!staleError && stale && stale.length > 0) {
      await supabase
        .from('tutor_messages')
        .delete()
        .in(
          'id',
          stale.map((row) => row.id),
        );
    }
  }

  const { error: sessionError } = await supabase
    .from('tutor_sessions')
    .update({
      message_count: Math.min(newCount, SESSION_MESSAGE_CAP),
      tokens_used: session.tokensUsed + Math.max(0, args.tokensUsed),
      mode: args.mode,
      // updated_at is bumped by the tutor_sessions_set_updated_at trigger.
    })
    .eq('id', session.sessionId);
  if (sessionError) throw sessionError;
}

/**
 * Resume-on-open read: the newest (user, topic) session within the reuse
 * window, with its most recent messages in chronological order. Null when
 * there is nothing to resume (or on any failure — resume is best-effort).
 */
export async function loadActiveSession(
  supabase: Supabase,
  userId: string,
  topicId: string | null,
): Promise<ActiveTutorSession | null> {
  try {
    let query = supabase
      .from('tutor_sessions')
      .select('id')
      .eq('user_id', userId)
      .gte('updated_at', reuseCutoffIso())
      .order('updated_at', { ascending: false })
      .limit(1);
    query = topicId === null ? query.is('topic_id', null) : query.eq('topic_id', topicId);
    const { data: session, error } = await query.maybeSingle();
    if (error || !session) return null;

    const { data: rows, error: messagesError } = await supabase
      .from('tutor_messages')
      .select('role, content')
      .eq('session_id', session.id)
      .in('role', ['user', 'assistant'])
      .order('created_at', { ascending: false })
      .limit(RESUME_MESSAGE_LIMIT);
    if (messagesError) return null;

    const messages: PersistedTutorMessage[] = (rows ?? [])
      .reverse()
      .map((row) => ({ role: row.role as 'user' | 'assistant', content: row.content }));
    if (messages.length === 0) return null;
    return { sessionId: session.id, messages };
  } catch {
    return null;
  }
}
