import { test, expect } from '@playwright/test';

/**
 * Lane L (Learn hub / Courses / Lessons) hardening regression. Asserts the learn
 * hub and the course catalog render a real END STATE — never a blank/white page —
 * whether content is seeded or still in preparation. Covers the empty/coming-soon
 * paths too, since those must still show a heading + a way forward.
 */

test('learn hub renders an end state (path or "choose your class")', async ({ page }) => {
  await page.goto('/learn', { waitUntil: 'domcontentloaded' });

  // The page resolves to one of two valid end states — never blank.
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();

  const body = (await page.locator('body').innerText()).toLowerCase();
  const isPath = /your learning path|readiness|today/.test(body);
  const isChooseClass = /choose your class/.test(body);
  expect(isPath || isChooseClass).toBe(true);

  // Whichever state, there is always a visible, actionable next step.
  await expect(page.getByRole('link').first()).toBeVisible();
});

test('course catalog renders an end state (course grid or coming-soon)', async ({ page }) => {
  await page.goto('/courses', { waitUntil: 'domcontentloaded' });

  // The catalog heading always renders.
  await expect(page.getByRole('heading', { name: /power engineering, class by class/i })).toBeVisible();

  const courseLinks = page.locator('a[href^="/courses/"]');
  const count = await courseLinks.count();

  if (count > 0) {
    // Seeded: the first course card links to a detail page that itself renders.
    const href = await courseLinks.first().getAttribute('href');
    expect(href).toBeTruthy();
    await page.goto(href!, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Either a syllabus or a graceful "coming soon" — never blank.
    const detail = (await page.locator('body').innerText()).toLowerCase();
    expect(/sopeec syllabus|syllabus coming soon/.test(detail)).toBe(true);
  } else {
    // Empty catalog: the "coming soon" empty state + a path to pricing is shown.
    const body = (await page.locator('body').innerText()).toLowerCase();
    expect(/catalog coming soon/.test(body)).toBe(true);
    await expect(page.getByRole('link', { name: /pricing|plans/i }).first()).toBeVisible();
  }
});
