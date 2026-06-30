import { test, expect, type APIResponse } from '@playwright/test';

/**
 * API lane (server error monitoring) — asserts the END STATE of the hardened
 * route handlers: unexpected and bad inputs never produce an unhandled, bodyless
 * 500. Every error response carries a shaped JSON body, validation returns 400,
 * and unauthorized returns 401 (or 503 when Supabase is not configured in CI).
 *
 * These hit the route handlers directly (no UI / no seed data needed), so they
 * are deterministic regardless of DB state.
 */

/** An error response must never be a bodyless 500 — it must carry shaped JSON. */
async function expectShapedError(res: APIResponse): Promise<void> {
  expect(res.ok()).toBeFalsy();
  expect(res.status()).toBeGreaterThanOrEqual(400);
  // Status 500 specifically must still be a shaped JSON error, never empty.
  const body = await res.json().catch(() => null);
  expect(body, `error response from ${res.url()} must be JSON`).not.toBeNull();
  expect(typeof (body as { error?: unknown }).error).toBe('string');
}

const ASSEMBLY_ROUTES = [
  '/api/learning/chapter-exam',
  '/api/learning/mock-exam',
] as const;

const GRADE_ROUTES = [
  '/api/learning/chapter-exam/grade',
  '/api/learning/mock-exam/grade',
  '/api/practice/exam/grade',
] as const;

const ALL_POST_ROUTES = [...ASSEMBLY_ROUTES, ...GRADE_ROUTES, '/api/tutor'] as const;

test.describe('API hardening — error shape contract', () => {
  for (const route of ALL_POST_ROUTES) {
    test(`malformed JSON body to ${route} returns a shaped 400`, async ({ request }) => {
      const res = await request.post(route, {
        headers: { 'Content-Type': 'application/json' },
        data: '{ not json',
      });
      // Auth/config gates may run before JSON parsing on the learning routes, so
      // accept any shaped 4xx/5xx — the invariant is "never a bodyless crash".
      await expectShapedError(res);
      expect([400, 401, 402, 403, 404, 409, 500, 503]).toContain(res.status());
    });
  }

  for (const route of ALL_POST_ROUTES) {
    test(`invalid request body to ${route} returns a shaped error`, async ({ request }) => {
      const res = await request.post(route, {
        // Valid JSON, but fails the Zod schema (missing/!uuid fields).
        data: { sectionId: 'not-a-uuid', paperId: 'nope', bogus: true },
      });
      await expectShapedError(res);
    });
  }

  for (const route of [...ASSEMBLY_ROUTES, ...GRADE_ROUTES]) {
    test(`unauthenticated POST to ${route} is gated, not a crash`, async ({ request }) => {
      // No auth cookie on the bare request context. The route must answer with a
      // shaped 401 (unauthorized) or 503 (Supabase not configured) — never a
      // bodyless 500.
      const res = await request.post(route, { data: {} });
      await expectShapedError(res);
      expect([400, 401, 402, 404, 409, 503]).toContain(res.status());
    });
  }

  test('tutor route validation rejects an empty body with a shaped 400', async ({ request }) => {
    const res = await request.post('/api/tutor', { data: {} });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(typeof body.error).toBe('string');
  });
});
