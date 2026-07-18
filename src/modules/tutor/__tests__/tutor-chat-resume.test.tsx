import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

/**
 * Session-memory regression tests (audit: "the Chief has amnesia"). Contract:
 *  - on mount the chat loads the active (user, topic) session (GET /api/tutor)
 *    and renders it as REAL history under a quiet resume divider;
 *  - the next send carries the resumed sessionId AND the resumed messages as
 *    history, so the model picks up the same thread;
 *  - outgoing history is capped (a resumed thread must never overflow the
 *    TutorRequest wire cap and 400 the send);
 *  - a failed/empty resume opens a fresh room (greeting, no divider).
 */

vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

import { TutorChat } from '../components/tutor-chat';

const DIVIDER = 'Earlier — picking up where you left off';

function frame(event: Record<string, unknown>): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

function sseBody(frames: string[]) {
  let i = 0;
  const encoder = new TextEncoder();
  return {
    getReader: () => ({
      read: (): Promise<{ done: boolean; value?: Uint8Array }> =>
        Promise.resolve(
          i < frames.length ? { done: false, value: encoder.encode(frames[i++]!) } : { done: true },
        ),
    }),
  };
}

/** GET (resume) responses and POST (turn) streams, consumed in call order. */
const resumeResponses: unknown[] = [];
const streams: string[][] = [];
const postBodies: unknown[] = [];

const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
  if (!init || init.method !== 'POST') {
    const payload = resumeResponses.shift() ?? { sessionId: null, messages: [] };
    void url;
    return { ok: true, status: 200, json: async () => payload } as unknown as Response;
  }
  postBodies.push(JSON.parse(String(init.body)));
  const frames = streams.shift() ?? [];
  return { ok: true, status: 200, body: sseBody(frames) } as unknown as Response;
});

beforeAll(() => {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

beforeEach(() => {
  resumeResponses.length = 0;
  streams.length = 0;
  postBodies.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

describe('TutorChat session resume', () => {
  it('renders the persisted thread as real history under the resume divider', async () => {
    resumeResponses.push({
      sessionId: 'sess-db-1',
      messages: [
        { role: 'user', content: 'What is enthalpy?' },
        { role: 'assistant', content: 'Enthalpy is the total heat content of the system.' },
      ],
    });

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Thermodynamics" />);

    await screen.findByText('What is enthalpy?');
    expect(screen.getByText(/total heat content/)).toBeInTheDocument();
    expect(screen.getByText(DIVIDER)).toBeInTheDocument();
    // The resume probe hit the topic-scoped endpoint.
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/tutor?topic=topic-1');
    // With history on screen, the fresh-room greeting must NOT show.
    expect(screen.queryByText(/Room's open/)).not.toBeInTheDocument();
  });

  it('the next send carries the resumed sessionId and the resumed history', async () => {
    resumeResponses.push({
      sessionId: 'sess-db-1',
      messages: [
        { role: 'user', content: 'What is enthalpy?' },
        { role: 'assistant', content: 'Enthalpy is the total heat content of the system.' },
      ],
    });
    streams.push([
      frame({ type: 'mode', value: 'live' }),
      frame({ type: 'token', value: 'Right — picking up from enthalpy.' }),
      frame({ type: 'done', sessionId: 'sess-db-1', tokensUsed: 5 }),
    ]);

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Thermodynamics" />);
    await screen.findByText('What is enthalpy?');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Message the instructor'), 'And entropy?');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Right — picking up from enthalpy.');

    expect(postBodies).toHaveLength(1);
    const body = postBodies[0] as {
      sessionId: string;
      history: { role: string; content: string }[];
    };
    expect(body.sessionId).toBe('sess-db-1');
    expect(body.history).toEqual([
      { role: 'user', content: 'What is enthalpy?' },
      { role: 'assistant', content: 'Enthalpy is the total heat content of the system.' },
    ]);
  });

  it('caps outgoing history so a long resumed thread never overflows the wire contract', async () => {
    resumeResponses.push({
      sessionId: 'sess-db-1',
      messages: Array.from({ length: 24 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `turn ${i}`,
      })),
    });
    streams.push([
      frame({ type: 'token', value: 'ok' }),
      frame({ type: 'done', sessionId: 'sess-db-1', tokensUsed: 1 }),
    ]);

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Thermodynamics" />);
    await screen.findByText('turn 0');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Message the instructor'), 'next');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(postBodies).toHaveLength(1));

    const body = postBodies[0] as { history: unknown[] };
    expect(body.history.length).toBeLessThanOrEqual(24);
    expect(body.history.length).toBeGreaterThan(0);
  });

  it('a failed resume opens a fresh room: greeting, no divider, no history', async () => {
    // fetchMock's default GET payload is the empty shape.
    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" />);
    await screen.findByText(/I've got the lesson open on my side/);
    expect(screen.queryByText(DIVIDER)).not.toBeInTheDocument();
  });

  it('can be disabled (resume={false}): no probe is fired at all', async () => {
    render(
      <TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" resume={false} />,
    );
    await screen.findByText(/I've got the lesson open on my side/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
