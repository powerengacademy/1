import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Accessibility (toward WCAG 2 AA) + zero console errors on the public pages
 * that don't need auth or Phase-4 content. Fails on serious/critical violations;
 * logs the full list for triage.
 */
const PUBLIC_PAGES = ['/', '/pricing', '/login', '/signup', '/blog'];

for (const path of PUBLIC_PAGES) {
  test(`a11y + no console errors: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(path);
    await page.waitForLoadState('networkidle');

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.length,
    }));
    expect(blocking, `${path} a11y violations: ${JSON.stringify(summary, null, 2)}`).toEqual([]);
    expect(errors, `${path} console errors:\n${errors.join('\n')}`).toEqual([]);
  });
}

/**
 * Fix #6a — "Skip to main content" (WCAG 2.4.1). The first Tab must reveal a skip
 * link as the first focusable element, and it must target an existing <main id="main">.
 */
test.describe('skip link', () => {
  for (const path of ['/', '/pricing']) {
    test(`skip link is the first focusable element and targets #main: ${path}`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');

      // The <main id="main"> landmark must exist (the skip target).
      await expect(page.locator('main#main')).toHaveCount(1);

      // The skip link exists in the DOM (visually hidden until focused).
      const skip = page.getByRole('link', { name: /skip to main content/i });
      await expect(skip).toHaveCount(1);
      await expect(skip).toHaveAttribute('href', '#main');

      // First Tab from the top of the page lands on the skip link (it is first).
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
    });
  }
});

test.describe('mobile navigation', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('hamburger menu opens and closes (Escape)', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Open menu' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    const menu = page.locator('#mobile-menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Pricing' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });
});
