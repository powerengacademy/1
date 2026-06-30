import { test, expect } from '@playwright/test';

/**
 * /dashboard is the SECONDARY "Progress" view (reached from the avatar menu), NOT a
 * second home — /learn is the one home. So it shows the progress widgets (analytics,
 * study plan, weak areas, the climb summary) and reads as "Progress", but it must NOT
 * carry a "next best action" home CTA. Keeping that CTA here is what made it read as
 * a second home through three prior passes (V2 §5.2).
 */
test.describe('dashboard = secondary Progress (not a second home)', () => {
  test('renders the Progress widgets and reads as Progress', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page, 'bounced to /login from /dashboard').not.toHaveURL(/\/login/);

    await expect(page.getByRole('heading', { name: /your progress/i })).toBeVisible();
    await expect(page.getByRole('region', { name: /learning analytics/i })).toBeVisible();
    await expect(page.getByText(/overall mastery/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /path to exam-ready/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /weak areas/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /your climb/i })).toBeVisible();
  });

  test('is NOT a home: no "next best action" entry point lives here', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    // The single next step belongs to /learn (the one home). Its absence here is
    // exactly what stops /dashboard being a second home.
    await expect(page.getByRole('region', { name: /next best action/i })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /welcome back/i })).toHaveCount(0);
  });
});
