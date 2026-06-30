import { describe, it, expect } from 'vitest';
import { resolveContentGate, servableQuestionFilter } from '../content-gate';

/**
 * Safety lock (#9 / CLAUDE.md §13): the "FOUNDER PREVIEW — draft content" banner and
 * the draft content it flags are the SAME gate. So this proves a real production
 * student can never receive either — no config slip can flip it on.
 */
describe('content gate — draft never reaches a production student', () => {
  it('a production deploy ignores ALLOW_DRAFT_CONTENT entirely', () => {
    const gate = resolveContentGate({ VERCEL_ENV: 'production', ALLOW_DRAFT_CONTENT: 'true' });
    expect(gate.includeDraft).toBe(false);
    const f = servableQuestionFilter(gate);
    expect(f.verificationStatuses).toEqual(['human_verified']);
    expect(f.statuses).toEqual(['published']);
  });

  it('founder-preview (non-production) honors the flag', () => {
    expect(resolveContentGate({ VERCEL_ENV: 'preview', ALLOW_DRAFT_CONTENT: 'true' }).includeDraft).toBe(true);
    // local next dev/start has no VERCEL_ENV
    expect(resolveContentGate({ ALLOW_DRAFT_CONTENT: 'true' }).includeDraft).toBe(true);
  });

  it('defaults closed: without the flag, no draft anywhere', () => {
    expect(resolveContentGate({ VERCEL_ENV: 'preview' }).includeDraft).toBe(false);
    expect(resolveContentGate({}).includeDraft).toBe(false);
  });
});
