import { defineConfig, devices } from '@playwright/test';

/**
 * E2E config. Three projects:
 *  - setup: logs in the seeded e2e user ONCE and saves storageState (so authed
 *    specs reuse the session instead of re-hitting the sign-in rate limit).
 *  - public: unauthenticated specs (smoke, a11y on marketing/auth pages).
 *  - authed: depends on setup; runs with the saved session cookies.
 *
 * Locally we reuse a server you already started on E2E_PORT (default 3000); in CI
 * the webServer builds + starts one.
 */
const PORT = process.env.E2E_PORT ?? '3000';
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const authFile = 'tests/e2e/.auth/user.json';

export default defineConfig({
  testDir: './tests/e2e',
  // Single worker / serial: every authenticated navigation calls the Supabase
  // auth endpoint, and a parallel burst trips its rate limit (429) — which is
  // exactly the bug this suite guards against. Real users never burst like that.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : [['list']],
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'public',
      testMatch: /.*\.spec\.ts/,
      testIgnore: /.*\.authed\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'authed',
      testMatch: /.*\.authed\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: authFile },
    },
  ],
  webServer: {
    command: 'npm run build && npm run start',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
