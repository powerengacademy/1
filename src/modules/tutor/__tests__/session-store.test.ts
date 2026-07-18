import { describe, expect, it, vi } from 'vitest';

// session-store is a server module writing through the request-bound client;
// stub the server-only marker so its logic runs under vitest.
vi.mock('server-only', () => ({}));

import {
  RESUME_MESSAGE_LIMIT,
  SESSION_MESSAGE_CAP,
  loadActiveSession,
  persistTutorExchange,
  resolveSessionForTurn,
  type ResolvedTutorSession,
} from '../session-store';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Minimal chainable Supabase fake: every filter/order/limit call returns the
 * builder; awaiting it (or maybeSingle/single) resolves the NEXT queued result.
 * Each builder logs its table + called ops so tests can assert the query shape.
 */
interface QueryLog {
  table: string;
  ops: [string, unknown[]][];
}

function fakeSupabase(results: unknown[]) {
  const logs: QueryLog[] = [];
  const from = (table: string) => {
    const log: QueryLog = { table, ops: [] };
    logs.push(log);
    const result = results.shift() ?? { data: null, error: null };
    const builder: Record<string, unknown> = {};
    const chain =
      (name: string) =>
      (...args: unknown[]) => {
        log.ops.push([name, args]);
        return builder;
      };
    for (const name of ['select', 'insert', 'update', 'delete', 'eq', 'gte', 'is', 'in', 'order', 'limit']) {
      builder[name] = chain(name);
    }
    builder.maybeSingle = () => Promise.resolve(result);
    builder.single = () => Promise.resolve(result);
    // Awaitable builder (insert/delete/select without a terminal call).
    builder.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject);
    return builder;
  };
  return { client: { from } as unknown as SupabaseClient<Database>, logs };
}

const op = (log: QueryLog, name: string) => log.ops.filter(([n]) => n === name);

const USER = 'user-1';

describe('resolveSessionForTurn', () => {
  it('reuses the newest (user, topic) session inside the window and derives the missed count', async () => {
    const { client, logs } = fakeSupabase([
      { data: { id: 'sess-1', message_count: 6, tokens_used: 900 }, error: null },
      { data: null, error: null, count: 2 }, // missed count
    ]);
    const resolved = await resolveSessionForTurn(client, {
      userId: USER,
      topicId: 'topic-1',
      courseId: null,
      clientSessionId: null,
      mode: 'live',
    });
    expect(resolved).toEqual({
      sessionId: 'sess-1',
      resumed: true,
      messageCount: 6,
      tokensUsed: 900,
      missedCount: 2,
    });
    // The find is scoped to (user, topic) within the reuse window.
    expect(logs[0]!.table).toBe('tutor_sessions');
    expect(op(logs[0]!, 'eq')).toEqual(
      expect.arrayContaining([
        ['eq', [expect.stringContaining('user_id'), USER]],
        ['eq', ['topic_id', 'topic-1']],
      ]),
    );
    expect(op(logs[0]!, 'gte')[0]![1][0]).toBe('updated_at');
    // The recap count reads incorrect assessments only.
    expect(logs[1]!.table).toBe('tutor_messages');
    expect(op(logs[1]!, 'eq')).toEqual(
      expect.arrayContaining([['eq', ['assessment', 'incorrect']]]),
    );
  });

  it('starts a FRESH session when nothing is inside the reuse window', async () => {
    const { client, logs } = fakeSupabase([
      { data: null, error: null }, // no active session
      { data: { id: 'sess-new' }, error: null }, // insert returning
    ]);
    const resolved = await resolveSessionForTurn(client, {
      userId: USER,
      topicId: null,
      courseId: 'course-1',
      clientSessionId: null,
      mode: 'offline_coach',
      title: 'Boiler safety valves',
    });
    expect(resolved).toEqual({
      sessionId: 'sess-new',
      resumed: false,
      messageCount: 0,
      tokensUsed: 0,
      missedCount: 0,
    });
    // The general room filters topic_id IS NULL (not eq null).
    expect(op(logs[0]!, 'is')[0]![1]).toEqual(['topic_id', null]);
    const inserted = op(logs[1]!, 'insert')[0]![1][0] as Record<string, unknown>;
    expect(inserted).toMatchObject({
      user_id: USER,
      topic_id: null,
      course_id: 'course-1',
      mode: 'offline_coach',
      title: 'Boiler safety valves',
    });
  });

  it('prefers the thread-echoed sessionId when the owner-scoped read confirms it', async () => {
    const { client, logs } = fakeSupabase([
      { data: { id: 'sess-echo', message_count: 4, tokens_used: 100 }, error: null },
      { data: null, error: null, count: 0 },
    ]);
    const resolved = await resolveSessionForTurn(client, {
      userId: USER,
      topicId: 'topic-1',
      courseId: null,
      clientSessionId: 'sess-echo',
      mode: 'live',
    });
    expect(resolved?.sessionId).toBe('sess-echo');
    expect(resolved?.resumed).toBe(true);
    // Ownership is part of the lookup — a foreign id can never resolve.
    expect(op(logs[0]!, 'eq')).toEqual(
      expect.arrayContaining([
        ['eq', ['id', 'sess-echo']],
        ['eq', ['user_id', USER]],
      ]),
    );
  });

  it('falls through an unknown client sessionId to the (user, topic) lookup', async () => {
    const { client } = fakeSupabase([
      { data: null, error: null }, // echoed id not found (ephemeral/foreign)
      { data: { id: 'sess-topic', message_count: 0, tokens_used: 0 }, error: null },
    ]);
    const resolved = await resolveSessionForTurn(client, {
      userId: USER,
      topicId: 'topic-1',
      courseId: null,
      clientSessionId: 'not-a-real-session',
      mode: 'live',
    });
    expect(resolved?.sessionId).toBe('sess-topic');
    expect(resolved?.resumed).toBe(false);
  });

  it('returns null (never throws) when the store errors — the turn runs ephemeral', async () => {
    const { client } = fakeSupabase([
      { data: null, error: null },
      { data: null, error: new Error('insert failed') },
    ]);
    await expect(
      resolveSessionForTurn(client, {
        userId: USER,
        topicId: 'topic-1',
        courseId: null,
        clientSessionId: null,
        mode: 'live',
      }),
    ).resolves.toBeNull();
  });
});

function session(overrides: Partial<ResolvedTutorSession> = {}): ResolvedTutorSession {
  return {
    sessionId: 'sess-1',
    resumed: true,
    messageCount: 6,
    tokensUsed: 500,
    missedCount: 0,
    ...overrides,
  };
}

describe('persistTutorExchange', () => {
  it('appends the user turn then the reply (ordered timestamps) and bumps the session counters', async () => {
    const { client, logs } = fakeSupabase([
      { error: null }, // messages insert
      { error: null }, // session update
    ]);
    await persistTutorExchange(client, {
      session: session(),
      userMessage: 'What is enthalpy?',
      assistantText: 'Total heat content. [check follows]',
      assessment: 'correct',
      tokensUsed: 42,
      mode: 'live',
    });

    const rows = op(logs[0]!, 'insert')[0]![1][0] as Record<string, unknown>[];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ session_id: 'sess-1', role: 'user', content: 'What is enthalpy?' });
    expect(rows[1]).toMatchObject({
      session_id: 'sess-1',
      role: 'assistant',
      assessment: 'correct',
      tokens: 42,
    });
    // The user turn must sort strictly before the reply.
    expect(String(rows[0]!.created_at) < String(rows[1]!.created_at)).toBe(true);

    const update = op(logs[1]!, 'update')[0]![1][0] as Record<string, unknown>;
    expect(update).toMatchObject({ message_count: 8, tokens_used: 542, mode: 'live' });
  });

  it('trims the oldest rows once the session exceeds the message cap', async () => {
    const { client, logs } = fakeSupabase([
      { error: null }, // messages insert
      { data: [{ id: 'old-1' }, { id: 'old-2' }], error: null }, // stale select
      { error: null }, // delete
      { error: null }, // session update
    ]);
    await persistTutorExchange(client, {
      session: session({ messageCount: SESSION_MESSAGE_CAP }),
      userMessage: 'next question',
      assistantText: 'next answer',
      assessment: null,
      tokensUsed: 0,
      mode: 'live',
    });

    // Oldest-first select of exactly the overflow, then a targeted delete.
    expect(op(logs[1]!, 'order')[0]![1]).toEqual(['created_at', { ascending: true }]);
    expect(op(logs[1]!, 'limit')[0]![1]).toEqual([2]);
    expect(op(logs[2]!, 'delete')).toHaveLength(1);
    expect(op(logs[2]!, 'in')[0]![1]).toEqual(['id', ['old-1', 'old-2']]);
    // The stored count is clamped at the cap.
    const update = op(logs[3]!, 'update')[0]![1][0] as Record<string, unknown>;
    expect(update.message_count).toBe(SESSION_MESSAGE_CAP);
  });

  it('throws on a failed insert so the caller can report it (fire-and-forget upstream)', async () => {
    const { client } = fakeSupabase([{ error: new Error('rls denied') }]);
    await expect(
      persistTutorExchange(client, {
        session: session(),
        userMessage: 'q',
        assistantText: 'a',
        assessment: null,
        tokensUsed: 0,
        mode: 'live',
      }),
    ).rejects.toThrow();
  });
});

describe('loadActiveSession', () => {
  it('returns the recent thread in chronological order, capped for resume', async () => {
    const { client, logs } = fakeSupabase([
      { data: { id: 'sess-1' }, error: null },
      {
        // Store returns DESC (newest first); the loader reverses to chronological.
        data: [
          { role: 'assistant', content: 'Enthalpy is total heat content.' },
          { role: 'user', content: 'What is enthalpy?' },
        ],
        error: null,
      },
    ]);
    const active = await loadActiveSession(client, USER, 'topic-1');
    expect(active).toEqual({
      sessionId: 'sess-1',
      messages: [
        { role: 'user', content: 'What is enthalpy?' },
        { role: 'assistant', content: 'Enthalpy is total heat content.' },
      ],
    });
    expect(op(logs[1]!, 'limit')[0]![1]).toEqual([RESUME_MESSAGE_LIMIT]);
    // System rows never reach the surface.
    expect(op(logs[1]!, 'in')[0]![1]).toEqual(['role', ['user', 'assistant']]);
  });

  it('returns null when there is no session, no messages, or an error', async () => {
    const none = fakeSupabase([{ data: null, error: null }]);
    await expect(loadActiveSession(none.client, USER, 'topic-1')).resolves.toBeNull();

    const emptyThread = fakeSupabase([
      { data: { id: 'sess-1' }, error: null },
      { data: [], error: null },
    ]);
    await expect(loadActiveSession(emptyThread.client, USER, 'topic-1')).resolves.toBeNull();

    const broken = fakeSupabase([{ data: null, error: new Error('boom') }]);
    await expect(loadActiveSession(broken.client, USER, null)).resolves.toBeNull();
  });
});
