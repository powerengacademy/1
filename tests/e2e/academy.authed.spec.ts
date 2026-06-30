import { test, expect } from '@playwright/test';

/**
 * Stage 2 — My Academy (the enrolled-classes home). The seeded e2e user has a
 * single enrolled class, so /academy passes them straight through to their class
 * home (/learn) with no extra click — the daily flow is unchanged. Also asserts
 * My Academy is reachable from the account menu (never a dead end).
 */

test('single-class learner: /academy passes through to the class home', async ({ page }) => {
  await page.goto('/academy', { waitUntil: 'domcontentloaded' });
  // Single class -> deep-link straight to the class home.
  await page.waitForURL(/\/learn/, { timeout: 15_000 });
  await expect(page).toHaveURL(/\/learn/);
  // The class home rendered its end state (its h1), not a blank page or a loop.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('My Academy is reachable from the account menu', async ({ page }) => {
  await page.goto('/learn', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /account menu/i }).click();
  await expect(page.getByRole('menuitem', { name: /my academy/i })).toBeVisible();
});
