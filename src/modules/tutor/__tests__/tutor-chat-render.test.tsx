import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

/**
 * Render-count regression tests for the chat's performance contract:
 *  - a composer keystroke re-renders ONLY the input row (no bubble work),
 *  - during a stream only the ONE growing bubble re-renders,
 *  - settled bubbles never re-run their markdown/KaTeX parse.
 * The spies wrap the REAL implementations, so behavior stays byte-identical —
 * we only count calls.
 */

// ReportProblem pulls a 'use server' feedback action via next/headers; stub it
// so the chat renders under jsdom (same pattern as review-runner.test.tsx).
vi.mock('@/components/feedback/report-problem', () => ({
  ReportProblem: () => <button type="button">Report a problem</button>,
}));

// Call-count spies on the two expensive parse paths (real output kept):
//  - renderInlineMd: the light streaming-safe pass (the growing bubble),
//  - TutorMarkdown: the full react-markdown pipeline (settled bubbles).
vi.mock('../components/inline-md', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/inline-md')>();
  return {
    ...actual,
    renderInlineMd: vi.fn(actual.renderInlineMd),
    TutorMarkdown: vi.fn(actual.TutorMarkdown),
  };
});

// Render spy on the bubble primitive: one call per (re-)rendered chat bubble.
vi.mock('@/components/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui')>();
  return { ...actual, ChatBubble: vi.fn(actual.ChatBubble) };
});

import { ChatBubble } from '@/components/ui';
import { renderInlineMd, TutorMarkdown } from '../components/inline-md';
import { MessageBubble, TutorChat } from '../components/tutor-chat';

const FINAL_1 = 'The **safety valve** lifts at $$P = 500$$ kPa.';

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

const inlineCallsWith = (text: string): number =>
  vi.mocked(renderInlineMd).mock.calls.filter(([t]) => t === text).length;
const markdownCallsWith = (text: string): number =>
  vi.mocked(TutorMarkdown).mock.calls.filter(([p]) => p.text === text).length;
const bubbleCallsWith = (children: string): number =>
  vi.mocked(ChatBubble).mock.calls.filter(([p]) => p.children === children).length;

beforeAll(() => {
  // jsdom has no Element.prototype.scrollTo (CSSOM View); the log auto-scrolls.
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});

beforeEach(() => {
  streams.length = 0;
  vi.mocked(renderInlineMd).mockClear();
  vi.mocked(TutorMarkdown).mockClear();
  vi.mocked(ChatBubble).mockClear();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

describe('TutorChat render isolation (performance contract)', () => {
  it('settled bubbles do not re-render on composer keystrokes or a later stream', async () => {
    streams.push(
      [
        frame({ type: 'mode', value: 'live' }),
        frame({ type: 'token', value: 'The **safety valve** ' }),
        frame({ type: 'token', value: 'lifts at $$P = 500$$ kPa.' }),
        frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 10 }),
      ],
      [
        frame({ type: 'token', value: 'Second answer.' }),
        frame({ type: 'done', sessionId: 'sess-1', tokensUsed: 4 }),
      ],
    );

    const user = userEvent.setup();
    render(<TutorChat initialTopicId="topic-1" initialTopicTitle="Boiler safety" />);

    const input = screen.getByLabelText('Message the instructor');
    await user.type(input, 'What is a safety valve?');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    // Turn 1 settles: streamed content rendered, composer re-enabled.
    await screen.findByText('safety valve');
    await waitFor(() => expect(input).not.toBeDisabled());

    // Once SETTLED, the full message is parsed through the markdown pipeline
    // exactly once — later parent re-renders (done/session state, a second
    // stream) hit the memo, not a re-parse.
    expect(markdownCallsWith(FINAL_1)).toBe(1);

    const inlineTotal = vi.mocked(renderInlineMd).mock.calls.length;
    const markdownTotal = vi.mocked(TutorMarkdown).mock.calls.length;
    const bubbleTotal = vi.mocked(ChatBubble).mock.calls.length;
    const userBubbleRenders = bubbleCallsWith('What is a safety valve?');
    expect(userBubbleRenders).toBeGreaterThan(0);

    // COMPOSER ISOLATION: keystrokes re-render only the input row — zero
    // bubble renders, zero markdown/KaTeX parses anywhere in the log.
    await user.type(input, 'Tell me more');
    expect(vi.mocked(ChatBubble).mock.calls.length).toBe(bubbleTotal);
    expect(vi.mocked(renderInlineMd).mock.calls.length).toBe(inlineTotal);
    expect(vi.mocked(TutorMarkdown).mock.calls.length).toBe(markdownTotal);

    // SECOND STREAM: only the new turn's bubbles render; the settled turn-1
    // bubbles are never re-rendered or re-parsed while chunks arrive.
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Second answer.');
    await waitFor(() => expect(input).not.toBeDisabled());

    expect(markdownCallsWith(FINAL_1)).toBe(1);
    expect(bubbleCallsWith('What is a safety valve?')).toBe(userBubbleRenders);
  });

  it('MessageBubble bails out on identical props and never re-parses unchanged content', () => {
    const content = 'Head is $$h = P / (\\rho g)$$ metres.';
    // pending=false with no streaming flag → the settled markdown path.
    const { rerender } = render(
      <MessageBubble role="assistant" content={content} pending={false} reduced={false} />,
    );
    expect(markdownCallsWith(content)).toBe(1);
    const bubbleTotal = vi.mocked(ChatBubble).mock.calls.length;

    // Identical props: React.memo skips the render entirely.
    rerender(<MessageBubble role="assistant" content={content} pending={false} reduced={false} />);
    expect(vi.mocked(ChatBubble).mock.calls.length).toBe(bubbleTotal);
    expect(markdownCallsWith(content)).toBe(1);

    // A prop change re-renders the bubble, but the parse stays keyed on content.
    rerender(<MessageBubble role="assistant" content={content} pending reduced={false} />);
    expect(vi.mocked(ChatBubble).mock.calls.length).toBe(bubbleTotal + 1);
    expect(markdownCallsWith(content)).toBe(1);
  });

  it('the streaming bubble uses the light inline renderer, then the full markdown path once settled', () => {
    const content = 'Boiling at $$T = 100$$ °C.';
    // streaming=true → the light, streaming-safe pass.
    const { rerender } = render(
      <MessageBubble role="assistant" content={content} pending={false} streaming reduced={false} />,
    );
    expect(inlineCallsWith(content)).toBe(1);
    expect(markdownCallsWith(content)).toBe(0);

    // Settling (streaming flips false) re-renders through the full markdown path.
    rerender(
      <MessageBubble role="assistant" content={content} pending={false} streaming={false} reduced={false} />,
    );
    expect(markdownCallsWith(content)).toBe(1);
  });
});
