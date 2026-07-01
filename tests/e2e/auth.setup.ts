import { test as setup, expect } from '@playwright/test';

/**
 * Authenticate once and persist the session for the authed project. Uses the
 * seeded e2e user (admin-created, email-confirmed). Drives the real login form so
 * the saved storageState contains genuine Supabase session cookies. Post-login
 * lands on the focused learning hub (/learn) or the dashboard.
 */
const authFile = 'tests/e2e/.auth/user.json';
const EMAIL = process.env.E2E_EMAIL ?? 'e2e@powerengacademy.test';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Test-Passw0rd1!';

setup('authenticate', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[type=email]', EMAIL);
  await page.fill('input[type=password]', PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Post-login lands on My Academy, which passes a single-class learner straight
  // through to their class home (/learn) — accept any of the settled landings.
  await page.waitForURL(/\/(academy|learn|dashboard)/, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/(academy|learn|dashboard)/);
  await page.context().storageState({ path: authFile });
});
