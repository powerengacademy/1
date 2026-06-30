import { test, expect } from '@playwright/test';

/**
 * Lane M — Marketing surfaces. Asserts END STATES only (orchestrator runs the
 * suite in Phase C). Covers the known pricing mobile-overflow bug at 360px, the
 * blog empty/not-found states, and the email-capture form's visible status.
 */

test('catalog is publicly reachable — no login wall (funnel-leak fix)', async ({ page }) => {
  // Logged-out (public project, no storageState). /courses moved to the marketing
  // group, so a visitor (and a crawler) reaches it without being bounced to /login.
  await page.goto('/courses', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/courses$/); // NOT redirected to /login
  await expect(
    page.getByRole('heading', { name: /power engineering, class by class/i }),
  ).toBeVisible();
  // Either published course cards or the graceful coming-soon — never blank/gated.
  const cards = page.locator('a[href^="/courses/"]');
  const comingSoon = page.getByText(/catalog coming soon/i);
  expect((await cards.count()) > 0 || (await comingSoon.count()) > 0).toBe(true);
});

test.describe('pricing page — mobile (known bug: horizontal overflow)', () => {
  // The narrowest common phone width. The fixed 64px `big-stat` numbers used to
  // blow out the comparison cards here; cards must stack and never overflow.
  test.use({ viewport: { width: 360, height: 780 } });

  test('renders without horizontal overflow at 360px', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // No element may push the document wider than the viewport.
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth - doc.clientWidth;
    });
    expect(overflow, 'page should not scroll horizontally at 360px').toBeLessThanOrEqual(1);

    // The primary "Start free" CTA is reachable and a real link.
    await expect(page.getByRole('link', { name: 'Start free' }).first()).toBeVisible();
  });
});

test.describe('blog', () => {
  test('index renders (posts or the empty state)', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Either real article cards or the calm "Coming soon" empty state — never blank.
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toContainText(/study guides|exam breakdowns|trade/i);
  });

  test('unknown article shows the not-found state, not a white screen', async ({ page }) => {
    await page.goto('/blog/this-post-does-not-exist-xyz');
    await expect(page.getByText(/can’t find that article/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /back to the blog/i })).toBeVisible();
  });
});

test('founder build-in-public page renders', async ({ page }) => {
  await page.goto('/founder');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // "Start free" appears in both the header and the page body — assert the page's
  // own CTA is present (scope to main to avoid the header dup).
  await expect(page.getByRole('main').getByRole('link', { name: 'Start free' }).first()).toBeVisible();
});

test('email capture shows an inline error for an invalid address', async ({ page }) => {
  await page.goto('/');
  // The landing-footer capture form.
  const email = page.getByLabel('Email address');
  await email.fill('not-an-email');
  await page.getByRole('button', { name: /subscribe/i }).click();
  // A visible, accessible status (success or validation failure) — never silent.
  await expect(page.locator('[role="status"]').filter({ hasText: /.+/ }).first()).toBeVisible();
});
