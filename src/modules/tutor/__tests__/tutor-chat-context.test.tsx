import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

/**
 * Missed-question carry-in tests (session-memory build, item 3). Contract:
 *  - the `context` prop rides along on the FIRST exchange's POST body
 *    (client -> api; the route validates + renders it into the system prompt);
 *  - once an exchange completes, the context is consumed — later sends are
 *    clean (the conversation itself is now the fresher context);
 *  - the empty-room greeting acknowledges the miss and offers a targeted
 *    quick start.
 */

vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

import { TutorChat } from '../components/tutor-chat';
import type { TutorConfusedBeatContext, TutorMissedQuestionContext } from '../context';

const MISSED: TutorMissedQuestionContext = {
  kind: 'missed-question',
  stem: 'Impulse equals which of the following?',
  options: ['Force x Time', 'Force x Distance'],
  selectedText: 'Force x Distance',
  correctText: 'Force x Time',
  explanation: 'Impulse is force multiplied by the time it acts.',
};

const CONFUSED_BEAT: TutorConfusedBeatContext = {
  kind: 'confused-beat',
  objectiveTitle: 'Applied mechanics',
  beatHeading: 'Impulse and momentum',
  beatMarkdown: 'Impulse is the force applied over a span of time; it changes momentum.',
};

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

const streams: string[][] = [];
const postBodies: unknown[] = [];
const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
  if (!init || init.method !== 'POST') {
    return {
      ok: true,
      status: 200,
      json: async () => ({ sessionId: null, messages: [] }),
    } as unknown as Response;
  }
  postBodies.push(JSON.parse(String(init.body)));
  const frames = streams.shift() ?? [];
  return { ok: true, status: 200, body: sseBody(frames) } as unknown as Response;
});

beforeAll(() => {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

beforeEach(() => {
  streams.length = 0;
  postBodies.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

describe('TutorChat missed-question carry-in', () => {
  it('forwards the context on the FIRST exchange only', async () => {
    streams.push(
      [
        frame({ type: 'mode', value: 'live' }),
        frame({ type: 'token', value: "You picked 'Force x Distance' — that's work, not impulse." }),
        frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 9 }),
      ],
      [
        frame({ type: 'token', value: 'Second answer.' }),
        frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 3 }),
      ],
    );

    render(
      <TutorChat initialTopicId="topic-1" initialTopicTitle="Applied mechanics" context={MISSED} />,
    );

    const user = userEvent.setup();
    const input = screen.getByLabelText('Message the instructor');
    await user.type(input, 'Why is my answer wrong?');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText(/that's work, not impulse/);
    await waitFor(() => expect(input).not.toBeDisabled());

    expect((postBodies[0] as { context: unknown }).context).toEqual(MISSED);

    // The exchange completed — the follow-up send must be clean.
    await user.type(input, 'Got it. Another example?');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Second answer.');
    expect(postBodies).toHaveLength(2);
    expect((postBodies[1] as { context?: unknown }).context).toBeUndefined();
  });

  it('quick-start chips send with the carried context too', async () => {
    streams.push([
      frame({ type: 'token', value: 'Walking you through it.' }),
      frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 4 }),
    ]);

    render(
      <TutorChat initialTopicId="topic-1" initialTopicTitle="Applied mechanics" context={MISSED} />,
    );

    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: /Walk me through the one I missed/ }),
    );
    await screen.findByText('Walking you through it.');

    const body = postBodies[0] as { context: unknown; message: string };
    expect(body.context).toEqual(MISSED);
    expect(body.message).toMatch(/question I just missed/);
  });

  it('the greeting acknowledges the miss instead of greeting cold', () => {
    render(
      <TutorChat initialTopicId="topic-1" initialTopicTitle="Applied mechanics" context={MISSED} />,
    );
    expect(screen.getByText(/I saw the one you just missed/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Walk me through the one I missed/ }),
    ).toBeInTheDocument();
    // The plain lesson greeting is replaced, not duplicated.
    expect(screen.queryByText(/Ask me anything in it, or take the drill/)).not.toBeInTheDocument();
  });

  it('confused-beat: forwards the beat context on the FIRST exchange and greets on it', async () => {
    streams.push([
      frame({ type: 'mode', value: 'live' }),
      frame({ type: 'token', value: 'Think of it like a hammer blow.' }),
      frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 7 }),
    ]);

    render(
      <TutorChat
        initialTopicId="topic-1"
        initialTopicTitle="Applied mechanics"
        context={CONFUSED_BEAT}
      />,
    );

    // The greeting opens on the confused beat, not a cold greeting or the miss copy.
    expect(screen.getByText(/come at it from a different angle/)).toBeInTheDocument();
    expect(screen.queryByText(/I saw the one you just missed/)).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Message the instructor'), "I don't get this part.");
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText(/hammer blow/);

    expect((postBodies[0] as { context: unknown }).context).toEqual(CONFUSED_BEAT);
  });

  it('confused-beat: the "explain this a different way" quick start carries the beat too', async () => {
    streams.push([
      frame({ type: 'token', value: 'Different angle coming up.' }),
      frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 4 }),
    ]);

    render(
      <TutorChat
        initialTopicId="topic-1"
        initialTopicTitle="Applied mechanics"
        context={CONFUSED_BEAT}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Explain this a different way/ }));
    await screen.findByText('Different angle coming up.');

    const body = postBodies[0] as { context: unknown; message: string };
    expect(body.context).toEqual(CONFUSED_BEAT);
    expect(body.message).toMatch(/didn't click/);
  });

  it('without the prop nothing changes: no context key on the wire, standard greeting', async () => {
    streams.push([
      frame({ type: 'token', value: 'Standard answer.' }),
      frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 2 }),
    ]);

    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Applied mechanics" />);
    expect(screen.getByText(/I've got the lesson open on my side/)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Message the instructor'), 'Teach me impulse.');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Standard answer.');
    expect((postBodies[0] as { context?: unknown }).context).toBeUndefined();
  });
});
