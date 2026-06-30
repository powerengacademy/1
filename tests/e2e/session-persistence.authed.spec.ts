import { test, expect } from '@playwright/test';

/**
 * The repeated-login regression (TOP PRIORITY). Reproduces the reported flow:
 * walk the whole authed journey incl. the new /learn routes, fire a concurrent
 * burst (parallel navigations + API calls) to provoke the refresh-token rotation
 * race, then reload and "return" in a fresh context. The session must survive all
 * of it — never bounced to /login, auth cookie intact.
 */
const PROTECTED = ['/dashboard', '/learn', '/learn/mock', '/curriculum', '/practice', '/review', '/account'];
const BOGUS = '00000000-0000-0000-0000-000000000000';

test.describe('session persistence', () => {
  test('stays authenticated across the full journey incl. new /learn routes', async ({ page }) => {
    for (let lap = 0; lap < 2; lap++) {
      for (const r of PROTECTED) {
        await page.goto(r, { waitUntil: 'domcontentloaded' });
        await expect(page, `bounced to /login from ${r} (lap ${lap})`).not.toHaveURL(/\/login/);
      }
    }
  });

  test('survives a concurrent burst of navigations + API calls', async ({ page, context }) => {
    const p2 = await context.newPage();
    const p3 = await context.newPage();
    for (let round = 0; round < 3; round++) {
      await Promise.all([
        page.goto('/learn'),
        p2.goto('/dashboard'),
        p3.goto('/practice'),
        page.request.post('/api/learning/mock-exam', { data: { paperId: BOGUS }, failOnStatusCode: false }),
        page.request.post('/api/learning/chapter-exam', { data: { sectionId: BOGUS }, failOnStatusCode: false }),
      ]);
      for (const pg of [page, p2, p3]) {
        await expect(pg, `logged out during burst round ${round}`).not.toHaveURL(/\/login/);
      }
    }
    await page.goto('/learn');
    await expect(page).not.toHaveURL(/\/login/);
    const cookies = await context.cookies();
    expect(cookies.some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))).toBe(true);
    await p2.close();
    await p3.close();
  });

  test('persists across reload and a returning session (fresh context, same storage)', async ({ page, browser }) => {
    await page.goto('/learn');
    await page.reload();
    await expect(page).not.toHaveURL(/\/login/);

    const ctx = await browser.newContext({ storageState: 'tests/e2e/.auth/user.json' });
    const fresh = await ctx.newPage();
    await fresh.goto('/learn');
    await expect(fresh, 'returning session bounced to /login').not.toHaveURL(/\/login/);
    await ctx.close();
  });
});
