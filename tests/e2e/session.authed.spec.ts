import { test, expect } from '@playwright/test';

/**
 * The regression that started this work: session must persist across EVERY
 * navigation and a hard refresh — never bounce back to /login. Also asserts no
 * console errors while walking the app.
 */
const APP_ROUTES = ['/dashboard', '/practice', '/account', '/courses', '/review', '/exam'];

test.describe('session persistence (authenticated)', () => {
  test('stays signed in across every app route and a hard refresh', async ({ page }) => {
    for (const route of APP_ROUTES) {
      await page.goto(route);
      await expect(page, `bounced to /login from ${route}`).not.toHaveURL(/\/login/);
    }
    await page.goto('/dashboard');
    await page.reload();
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('no console errors while navigating the app', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const route of APP_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
    }
    expect(errors, errors.join('\n---\n')).toEqual([]);
  });
});
