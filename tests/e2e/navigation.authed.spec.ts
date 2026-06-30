import { test, expect } from '@playwright/test';

/**
 * Lane N — mobile navigation reachability.
 *
 * The collapsed nav (Stage 5): the bar shows four class-scoped primaries
 * (Learn/Practice/Review/Tutor) plus a "More" sheet that surfaces the off-bar
 * destinations (Courses / Exam Sim / Progress / Account). This asserts the END
 * STATE: every destination stays reachable on a small (mobile) viewport.
 */
test.describe('mobile bottom nav', () => {
  // Force a phone-sized viewport so the md:hidden bottom nav renders.
  test.use({ viewport: { width: 390, height: 844 } });

  test('primaries are on the bar; More surfaces the off-bar destinations', async ({ page }) => {
    await page.goto('/learn');

    const bottomNav = page.getByRole('navigation', { name: 'Primary mobile' });
    await expect(bottomNav).toBeVisible();

    // The four class-scoped primaries are directly on the thumb arc.
    for (const label of ['Learn', 'Practice', 'Review', 'Tutor']) {
      await expect(bottomNav.getByRole('link', { name: label })).toBeVisible();
    }

    // The off-bar destinations live behind the More affordance.
    const more = bottomNav.getByRole('button', { name: 'More' });
    await expect(more).toBeVisible();
    await more.click();

    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    for (const label of ['Courses', 'Exam Sim', 'Progress', 'Account']) {
      await expect(sheet.getByRole('link', { name: label })).toBeVisible();
    }

    // Navigating from the sheet lands on the destination and closes the sheet.
    await sheet.getByRole('link', { name: 'Exam Sim' }).click();
    await expect(page).toHaveURL(/\/exam/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('every bottom-nav target meets the 44px touch minimum', async ({ page }) => {
    await page.goto('/learn');
    const bottomNav = page.getByRole('navigation', { name: 'Primary mobile' });
    const targets = bottomNav.getByRole('link');
    const count = await targets.count();
    for (let i = 0; i < count; i++) {
      const box = await targets.nth(i).boundingBox();
      expect(box, `target ${i} has a box`).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    const moreBox = await bottomNav.getByRole('button', { name: 'More' }).boundingBox();
    expect(moreBox!.height).toBeGreaterThanOrEqual(44);
  });
});
