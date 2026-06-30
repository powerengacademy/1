import { describe, expect, it } from 'vitest';
import { resolveContentGate, servableQuestionFilter } from '../content-gate';

/**
 * Structural safety: ALLOW_DRAFT_CONTENT serves draft in founder-preview, but a
 * REAL production deploy (VERCEL_ENV=production) NEVER serves draft, regardless
 * of the flag — so a config slip can't leak unverified safety content.
 */
describe('content gate prod safety', () => {
  it('serves draft in founder-preview when the flag is on', () => {
    const g = resolveContentGate({ ALLOW_DRAFT_CONTENT: 'true' });
    expect(g.includeDraft).toBe(true);
    expect(servableQuestionFilter(g).verificationStatuses).toContain('draft');
  });

  it('NEVER serves draft on a production deploy, even with the flag on', () => {
    const g = resolveContentGate({ ALLOW_DRAFT_CONTENT: 'true', VERCEL_ENV: 'production' });
    expect(g.includeDraft).toBe(false);
    expect(servableQuestionFilter(g).verificationStatuses).toEqual(['human_verified']);
  });

  it('honors the flag on Vercel preview deploys (founder QA)', () => {
    expect(resolveContentGate({ ALLOW_DRAFT_CONTENT: 'true', VERCEL_ENV: 'preview' }).includeDraft).toBe(true);
  });

  it('is safe by default (flag unset)', () => {
    expect(resolveContentGate({}).includeDraft).toBe(false);
  });
});
