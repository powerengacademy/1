import { readFileSync } from 'node:fs';
import { test as setup, expect } from '@playwright/test';

/**
 * Authenticate once and persist the session for the authed project. Uses the
 * seeded e2e user (admin-created, email-confirmed). Drives the real login form so
 * the saved storageState contains genuine Supabase session cookies. Post-login
 * lands on the focused learning hub (/learn) or the dashboard.
 *
 * Credentials come from the environment (CI) or .env.local (local dev) — the
 * password is NEVER hard-coded here; this file is committed.
 */
const authFile = 'tests/e2e/.auth/user.json';

function loadDotEnv(): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && m[1] && m[2] !== undefined) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
    return out;
  } catch {
    return {};
  }
}

const fileEnv = loadDotEnv();
const EMAIL = process.env.E2E_EMAIL ?? fileEnv.E2E_EMAIL ?? 'e2e@powerengacademy.test';
const PASSWORD = process.env.E2E_PASSWORD ?? fileEnv.E2E_PASSWORD ?? '';

setup.skip(!PASSWORD, 'E2E_PASSWORD not set (env or .env.local) — authed e2e tests skipped');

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
