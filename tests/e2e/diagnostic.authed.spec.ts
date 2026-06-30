import { test, expect } from '@playwright/test';

/**
 * The diagnostic now runs IN-FLOW inside the unified /onboarding journey (the
 * onboarding redesign), not on its own page. This guards the coherence contract:
 *  - the legacy /onboarding/diagnostic and /onboarding/class routes still resolve
 *    (they forward into the unified flow) instead of 404-ing;
 *  - an already-onboarded learner (the seeded e2e user) is never stranded in
 *    onboarding — they are sent on to the curriculum.
 * The full fresh-account diagnostic walk lives in onboarding-redesign.spec.ts.
 */
test('legacy onboarding routes forward coherently; onboarded user is not stranded', async ({
  page,
}) => {
  // The seeded authed user is already onboarded → legacy resume routes must NOT
  // dead-end them in onboarding; they land on the learning hub / dashboard.
  for (const route of ['/onboarding/diagnostic', '/onboarding/class', '/onboarding']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/(learn|dashboard)/, { timeout: 20_000 });
    await expect(page).toHaveURL(/\/(learn|dashboard)/);
  }
});
