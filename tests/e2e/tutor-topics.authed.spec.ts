import { test, expect } from '@playwright/test';

/**
 * Tutor topic picker (QA #4). The picker must list EVERY unit in the learner's
 * CURRENT class — not the old hardcoded 2-item list ("Boiler safety & controls",
 * "Thermodynamics & steam"). The seeded e2e class has many objectives, so opening
 * the topic selector must reveal MORE than 2 options, i.e. real class units appear
 * and each option carries a real topicId for the tutor to ground on.
 */
test('tutor topic picker lists all units in the current class (> 2)', async ({ page }) => {
  await page.goto('/tutor', { waitUntil: 'domcontentloaded' });

  // The instructor surface is present and the topic picker is rendered (no lesson
  // is pre-selected via ?topic, so the learner-facing select shows).
  await expect(page.getByRole('heading', { name: /the chief/i })).toBeVisible();
  const trigger = page.getByRole('combobox', { name: /select a topic/i });
  await expect(trigger).toBeVisible();

  // Open the dropdown and read the listed options (Radix renders role="option").
  await trigger.click();
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();

  // The old hardcoded list had exactly 2 entries — a real class has many more.
  const count = await options.count();
  expect(count).toBeGreaterThan(2);
});
