import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

/**
 * Fault-banner lifecycle regression tests (audit 2026-07-17 #1): the red
 * "ANN-04 · FAULT" annunciator sat PERMANENTLY above a conversation that was
 * demonstrably working. Contract under test:
 *  - an 'error' frame that precedes a turn's tokens is NON-STICKY — the moment
 *    the exchange starts replying (first token) the fault clears;
 *  - a completed turn ('done') never leaves a fault banner behind;
 *  - an 'error' frame AFTER tokens (a genuinely broken turn) still shows.
 */

// ReportProblem pulls a 'use server' feedback action via next/headers; stub it
// so the chat renders under jsdom (same pattern as tutor-chat-render.test.tsx).
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

import { TutorChat } from '../components/tutor-chat';

const FAULT_MSG =
  'The live instructor is unavailable right now. You can retry or switch to offline practice.';

function frame(event: Record<string, unknown>): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/** Minimal SSE body: one network chunk per frame, then done. */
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

const streams: string[][] = [];
const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
  // The mount-time session-resume probe (GET /api/tutor): nothing to resume in
  // these suites — only POSTs consume the queued SSE streams.
  if (!init || init.method !== 'POST') {
    return {
      ok: true,
      status: 200,
      json: async () => ({ sessionId: null, messages: [] }),
    } as unknown as Response;
  }
  const frames = streams.shift() ?? [];
  return { ok: true, status: 200, body: sseBody(frames) } as unknown as Response;
});

beforeAll(() => {
  // jsdom has no Element.prototype.scrollTo (CSSOM View); the log auto-scrolls.
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

beforeEach(() => {
  streams.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

async function sendMessage(text: string) {
  const user = userEvent.setup();
  const input = screen.getByLabelText('Message the instructor');
  await user.type(input, text);
  await user.click(screen.getByRole('button', { name: 'Send' }));
  return input;
}

describe('TutorChat fault banner lifecycle', () => {
  it('a pre-token error is non-sticky: the fault clears the moment the turn replies', async () => {
    // A session-start blip: the stream reports a fault, then recovers and
    // streams a full answer. The banner must NOT survive the working reply.
    streams.push([
      frame({ type: 'mode', value: 'live' }),
      frame({ type: 'error', message: FAULT_MSG, retryable: true }),
      frame({ type: 'token', value: 'Recovered — here is the walk-through.' }),
      frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 8 }),
    ]);

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" />);
    const input = await sendMessage('Walk me through a polytropic process.');

    await screen.findByText('Recovered — here is the walk-through.');
    await waitFor(() => expect(input).not.toBeDisabled());
    await waitFor(() => expect(screen.queryByText(FAULT_MSG)).not.toBeInTheDocument());
  });

  it('a mid-stream error AFTER tokens still shows (a chopped turn is a real fault)', async () => {
    streams.push([
      frame({ type: 'mode', value: 'live' }),
      frame({ type: 'token', value: 'Partial answer that then broke' }),
      frame({ type: 'error', message: FAULT_MSG, retryable: true }),
      // No 'done': the server ends the turn at the error.
    ]);

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" />);
    const input = await sendMessage('Teach me safety valves.');

    await screen.findByText('Partial answer that then broke');
    await waitFor(() => expect(input).not.toBeDisabled());
    expect(screen.getByText(FAULT_MSG)).toBeInTheDocument();
  });

  it('a fault from a failed turn clears once the NEXT exchange succeeds', async () => {
    // Turn 1 breaks after partial output → banner shows. Turn 2 works → the
    // banner must be gone above the working conversation.
    streams.push(
      [
        frame({ type: 'mode', value: 'live' }),
        frame({ type: 'token', value: 'Broken first turn' }),
        frame({ type: 'error', message: FAULT_MSG, retryable: true }),
      ],
      [
        frame({ type: 'mode', value: 'live' }),
        frame({ type: 'token', value: 'Second turn works fine.' }),
        frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 5 }),
      ],
    );

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" />);
    let input = await sendMessage('First question?');
    await screen.findByText('Broken first turn');
    await waitFor(() => expect(input).not.toBeDisabled());
    expect(screen.getByText(FAULT_MSG)).toBeInTheDocument();

    input = await sendMessage('Second question?');
    await screen.findByText('Second turn works fine.');
    await waitFor(() => expect(input).not.toBeDisabled());
    await waitFor(() => expect(screen.queryByText(FAULT_MSG)).not.toBeInTheDocument());
  });
});
