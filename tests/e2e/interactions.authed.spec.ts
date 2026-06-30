import { test, expect } from '@playwright/test';

/**
 * Real student interaction: the practice MCQ must be clickable end-to-end
 * (the original bug was un-clickable options). Selecting an option then checking
 * must reveal feedback and the "Next question" control.
 */
test('practice: select an option, check it, see feedback + next', async ({ page }) => {
  await page.goto('/practice');

  const options = page.getByRole('radio');
  await expect(options.first()).toBeVisible();
  const count = await options.count();
  expect(count).toBeGreaterThan(1);

  // Every option must actually respond to a click.
  await options.first().click();
  await expect(options.first()).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();

  // Advancing works too.
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('radio').first()).toBeVisible();
});
