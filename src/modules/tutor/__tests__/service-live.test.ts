import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Live Anthropic path (Sonnet-5 request shape + streaming contract). This
 * exercises the code path that only runs when a key is present:
 *  - the request has NO sampling params (temperature/top_p/top_k 400 on Sonnet 5);
 *  - the [[ASSESS:...]] control tag is stripped from the streamed tokens;
 *  - the truncation notice appends ONLY when the model stops at max_tokens;
 *  - a confused-beat carry-in reaches the system prompt on the first exchange.
 *
 * server-only is stubbed and the Anthropic SDK is mocked with a fake stream so
 * no network is touched.
 */

vi.mock('server-only', () => ({}));

// A KEY is present here (unlike service-persist.test.ts) so streamTutorTurn takes
// the LIVE path. The model id comes from config, never hardcoded.
vi.mock('@/lib/env.server', () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: 'sk-test-key',
    ANTHROPIC_MODEL: 'claude-sonnet-5',
    TUTOR_MAX_TOKENS: 1024,
  },
}));

// Capture the params the service hands the SDK, and drive a scripted fake stream.
const streamCalls: Array<Record<string, unknown>> = [];
let scriptedTextDeltas: string[] = [];
let scriptedStopReason: string = 'end_turn';

// Mirrors the @anthropic-ai/sdk MessageStream surface the service actually uses:
// it is an AsyncIterable of RawMessageStreamEvent (consumed via `for await`) and
// exposes finalMessage() -> Message. The service only touches those two, plus the
// content_block_delta / text_delta event shape and usage.input_tokens /
// usage.output_tokens / stop_reason on the final message — all reproduced here.
function makeFakeStream() {
  async function* events() {
    for (const text of scriptedTextDeltas) {
      yield { type: 'content_block_delta', delta: { type: 'text_delta', text } };
    }
    // An empty-text thinking block — adaptive-thinking blocks stream empty under
    // the default (omitted) display on Sonnet 5. The loop must ignore it (it is a
    // thinking_delta, not a text_delta) so no empty block ever leaks to the UI.
    yield { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: '' } };
  }
  const iterable = events();
  return {
    [Symbol.asyncIterator]: () => iterable,
    finalMessage: async () => ({
      usage: { input_tokens: 11, output_tokens: 22 },
      stop_reason: scriptedStopReason,
    }),
  };
}

// The service constructs `new Anthropic({ apiKey })` and calls
// `client.messages.stream(params)` — the default export is a class with a
// `messages.stream` method, matching the real SDK's constructor + call site.
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = {
      stream: (params: Record<string, unknown>) => {
        streamCalls.push(params);
        return makeFakeStream();
      },
    };
  },
}));

import type { TutorRequest, TutorStreamEvent } from '@/contracts';
import { streamTutorTurn } from '../service';
import { TUTOR_TRUNCATION_NOTICE } from '../service';

function request(overrides: Partial<TutorRequest> = {}): TutorRequest {
  return {
    sessionId: null,
    courseId: null,
    topicId: null,
    message: "I don't understand this.",
    history: [],
    ...overrides,
  };
}

async function drain(gen: AsyncGenerator<TutorStreamEvent>): Promise<TutorStreamEvent[]> {
  const events: TutorStreamEvent[] = [];
  for await (const event of gen) events.push(event);
  return events;
}

function streamedText(events: TutorStreamEvent[]): string {
  return events
    .filter((e): e is Extract<TutorStreamEvent, { type: 'token' }> => e.type === 'token')
    .map((e) => e.value)
    .join('');
}

beforeEach(() => {
  streamCalls.length = 0;
  scriptedTextDeltas = [];
  scriptedStopReason = 'end_turn';
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('live tutor request shape (Sonnet 5)', () => {
  it('sends NO sampling params, and sets adaptive thinking + high effort', async () => {
    scriptedTextDeltas = ['Here is the answer.'];
    await drain(streamTutorTurn(request()));

    expect(streamCalls).toHaveLength(1);
    const params = streamCalls[0]!;
    // Sampling params 400 on Sonnet 5 — none may be present.
    expect(params).not.toHaveProperty('temperature');
    expect(params).not.toHaveProperty('top_p');
    expect(params).not.toHaveProperty('top_k');
    // Adaptive thinking (the only on-mode) + high effort for explanation quality.
    expect(params.thinking).toEqual({ type: 'adaptive' });
    expect(params.output_config).toEqual({ effort: 'high' });
    // Model comes from config, not hardcoded.
    expect(params.model).toBe('claude-sonnet-5');
    // max_tokens honors the raised floor (8192) over the 1024 config default.
    expect(params.max_tokens).toBe(8192);
  });

  it('hides the trailing [[ASSESS:...]] tag from the streamed tokens', async () => {
    scriptedTextDeltas = ['Pressure is force over area.\n', '[[ASSESS: none]]'];
    const events = await drain(streamTutorTurn(request()));
    const text = streamedText(events);
    expect(text).toContain('Pressure is force over area.');
    expect(text).not.toContain('[[ASSESS');
    // The empty thinking-delta block never leaked either.
    expect(text).not.toContain('undefined');
  });

  it('appends the truncation notice ONLY when the model stops at max_tokens', async () => {
    scriptedTextDeltas = ['A long worked example that got cut off mid-'];
    scriptedStopReason = 'max_tokens';
    const events = await drain(streamTutorTurn(request()));
    expect(streamedText(events)).toContain(TUTOR_TRUNCATION_NOTICE.trim());
  });

  it('does NOT append the truncation notice on a normal end_turn', async () => {
    scriptedTextDeltas = ['A complete answer.'];
    scriptedStopReason = 'end_turn';
    const events = await drain(streamTutorTurn(request()));
    expect(streamedText(events)).not.toContain(TUTOR_TRUNCATION_NOTICE.trim());
  });

  it('carries a confused-beat context into the system prompt on the first exchange', async () => {
    scriptedTextDeltas = ['Think of the spring pushing back.'];
    await drain(
      streamTutorTurn(request(), {
        context: {
          kind: 'confused-beat',
          objectiveTitle: 'Safety valve operation',
          beatHeading: 'How the valve lifts',
          beatMarkdown: 'The disc lifts when steam force beats the spring.',
        },
      }),
    );
    const system = String(streamCalls[0]!.system);
    expect(system).toContain('THE LEARNER IS STUCK ON THIS BEAT');
    expect(system).toContain('Safety valve operation');
    expect(system).toContain('How the valve lifts');
    // The other kind's block is absent for a confused-beat carry-in.
    expect(system).not.toContain('THE QUESTION THEY JUST MISSED');
  });
});
