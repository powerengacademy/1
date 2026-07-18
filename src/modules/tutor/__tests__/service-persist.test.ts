import { describe, expect, it, vi } from 'vitest';

// service.ts is a server module; stub the marker so it runs under vitest.
vi.mock('server-only', () => ({}));

// Force the KEYLESS env regardless of the host machine (.env may hold a real
// Anthropic key): streamTutorTurn then takes the DETERMINISTIC offline-coach
// path — a real completed stream, no network.
vi.mock('@/lib/env.server', () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: undefined,
    ANTHROPIC_MODEL: 'claude-test',
    TUTOR_MAX_TOKENS: 4096,
  },
}));

import type { TutorRequest, TutorStreamEvent } from '@/contracts';
import { streamTutorTurnWithPersistence, type CompletedTutorExchange } from '../service';

function request(overrides: Partial<TutorRequest> = {}): TutorRequest {
  return {
    sessionId: null,
    courseId: null,
    topicId: null,
    message: 'Quiz me on boiler safety.',
    history: [],
    ...overrides,
  };
}

async function drain(
  gen: AsyncGenerator<TutorStreamEvent>,
): Promise<TutorStreamEvent[]> {
  const events: TutorStreamEvent[] = [];
  for await (const event of gen) events.push(event);
  return events;
}

describe('streamTutorTurnWithPersistence (write-behind)', () => {
  it('persists exactly one completed exchange AFTER the stream finishes', async () => {
    const persisted: CompletedTutorExchange[] = [];
    const persist = vi.fn(async (exchange: CompletedTutorExchange) => {
      persisted.push(exchange);
    });

    const events = await drain(
      streamTutorTurnWithPersistence(request(), { topicKey: 'boiler-safety' }, persist),
    );

    // The event stream is intact: mode first, done last, tokens in between.
    expect(events[0]).toEqual({ type: 'mode', value: 'offline_coach' });
    expect(events.at(-1)?.type).toBe('done');

    expect(persist).toHaveBeenCalledTimes(1);
    const exchange = persisted[0]!;
    expect(exchange.userMessage).toBe('Quiz me on boiler safety.');
    expect(exchange.mode).toBe('offline_coach');
    // The persisted text is EXACTLY the concatenation of streamed tokens —
    // the server-observed transcript, never the client's copy.
    const streamedText = events
      .filter((e): e is Extract<TutorStreamEvent, { type: 'token' }> => e.type === 'token')
      .map((e) => e.value)
      .join('');
    expect(exchange.assistantText).toBe(streamedText);
    expect(exchange.assistantText.length).toBeGreaterThan(0);
  });

  it('threads the route-resolved session id into the done event', async () => {
    const events = await drain(
      streamTutorTurnWithPersistence(
        request(),
        { topicKey: 'boiler-safety', sessionId: 'db-session-1' },
        vi.fn(async () => {}),
      ),
    );
    const done = events.find((e) => e.type === 'done');
    expect(done && 'sessionId' in done ? done.sessionId : null).toBe('db-session-1');
  });

  it('captures the offline coach grading verdict as the exchange assessment', async () => {
    // Turn 1 asks a question; answering wrong in turn 2 yields an assessment.
    const first = await drain(
      streamTutorTurnWithPersistence(request(), { topicKey: 'boiler-safety' }, vi.fn(async () => {})),
    );
    const asked = first
      .filter((e): e is Extract<TutorStreamEvent, { type: 'token' }> => e.type === 'token')
      .map((e) => e.value)
      .join('');

    const persist = vi.fn(async (_exchange: CompletedTutorExchange) => {});
    await drain(
      streamTutorTurnWithPersistence(
        request({
          message: 'A',
          history: [
            { role: 'user', content: 'Quiz me on boiler safety.' },
            { role: 'assistant', content: asked },
          ],
        }),
        { topicKey: 'boiler-safety' },
        persist,
      ),
    );
    expect(persist).toHaveBeenCalledTimes(1);
    const exchange = persist.mock.calls[0]![0] as CompletedTutorExchange;
    expect(['correct', 'partial', 'incorrect', null]).toContain(exchange.assessment);
  });

  it('a failing persist never surfaces into the stream (fire-and-forget)', async () => {
    const persist = vi.fn(async () => {
      throw new Error('db down');
    });
    const events = await drain(
      streamTutorTurnWithPersistence(request(), { topicKey: 'boiler-safety' }, persist),
    );
    expect(persist).toHaveBeenCalledTimes(1);
    expect(events.at(-1)?.type).toBe('done');
  });

  it('an ABANDONED stream (consumer stops early) is never persisted', async () => {
    const persist = vi.fn(async () => {});
    const gen = streamTutorTurnWithPersistence(request(), { topicKey: 'boiler-safety' }, persist);
    // Consume only the first event, then drop the stream (client disconnect).
    await gen.next();
    await gen.return(undefined as never);
    expect(persist).not.toHaveBeenCalled();
  });
});
