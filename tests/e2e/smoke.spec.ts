import { test, expect } from '@playwright/test';

/** Foundation smoke test — the root route renders the brand + design system. */
test('home renders the foundation page', async ({ page }) => {
  await page.goto('/');
  // Brand logo (header link) + the hero headline.
  await expect(page.getByRole('link', { name: 'Power Engineer Pro' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // The signature gauge dial exposes meter semantics.
  await expect(page.getByRole('meter').first()).toBeVisible();
});
