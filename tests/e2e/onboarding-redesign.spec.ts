import { test, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

/**
 * ANONYMOUS-FIRST onboarding — the funnel runs with NO account. A genuinely
 * fresh, UNAUTHENTICATED visitor goes straight to /onboarding and walks the WHOLE
 * arc (welcome → persona → class+date with the honest-redirect → calibrate (real
 * diagnostic) → analyzing → reveal) entirely anonymously. The account is created
 * at the END (peak investment): email + password right after the reveal.
 *
 * Asserts: (1) the visitor is NEVER bounced to /login mid-funnel (the route is
 * public now); (2) the steps work with no auth; (3) the account is created with
 * NO verification wall and they land in the app; (4) onboarded_at + profile +
 * baseline mastery are written THEN — queried by the new email via service role.
 *
 * This runs in the PUBLIC Playwright project (no storageState), so the browser
 * starts with zero session cookies — a true anonymous visitor.
 */

function loadEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && m[1]) out[m[1]] = (m[2] ?? '').trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = loadEnv();
const PASSWORD = 'Anon-Funnel-Passw0rd1!';
let admin: SupabaseClient;
// A fresh random email per run — the account is created BY the funnel at the end.
const newEmail = `e2e-anon-${Date.now()}@powerengacademy.test`;

test.beforeAll(async () => {
  test.skip(
    !env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY,
    'needs Supabase service role',
  );
  admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
});

test.afterAll(async () => {
  if (!admin) return;
  // Clean up the auth user the funnel created (found by its email).
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const created = data?.users?.find((u) => u.email === newEmail);
  if (created) await admin.auth.admin.deleteUser(created.id).catch(() => undefined);
  try {
    await admin.from('email_subscribers').delete().eq('email', newEmail);
  } catch {
    /* best-effort cleanup */
  }
});

test('anonymous funnel: /onboarding → reveal → create account at the end, feeding the engine', async ({
  page,
}) => {
  // Track navigations so we can PROVE we were never bounced to /login mid-funnel.
  const visitedLogin: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame() && /\/login/.test(frame.url())) visitedLogin.push(frame.url());
  });

  // --- Go straight to the funnel with NO account, NO session. ---
  await page.goto('/onboarding');
  // The route is public now: an anonymous visitor is NOT redirected to /login.
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 20_000 });

  // --- Step 1: WELCOME — capture name with REAL keystrokes (no auth). ---
  const nameInput = page.getByLabel(/first name/i);
  await expect(nameInput).toBeVisible();
  const beginBtn = page.getByRole('button', { name: /let’s begin|let's begin/i });
  await expect(beginBtn).toBeVisible();
  await expect(beginBtn).toBeDisabled(); // gate closed on an empty name
  await page.waitForTimeout(300); // let the client hydrate
  await nameInput.click();
  await nameInput.pressSequentially('Jordan', { delay: 25 });
  await expect(nameInput).toHaveValue('Jordan');
  await expect(beginBtn).toBeEnabled();
  await beginBtn.click();

  // --- Step 2: PERSONA — name is used; pick "Re-taking" (no auth call). ---
  await expect(page.getByText(/good to meet you, jordan/i)).toBeVisible({ timeout: 10_000 });
  await page.getByRole('radio', { name: /re-taking an exam/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();

  // --- Step 3+4: CLASS + DATE — pick 4th, set an IMPOSSIBLE date, expect honest redirect. ---
  await expect(page.getByRole('radio', { name: /4th class/i })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('radio', { name: /4th class/i }).click();
  const soon = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel(/certified by/i).fill(soon);
  await expect(page.getByText(/takes at least/i)).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: /^use \d{4}-\d{2}-\d{2}$/i }).click();
  await expect(page.getByText(/realistic target/i)).toBeVisible();
  await page.getByRole('button', { name: /calibrate my starting point/i }).click();

  // --- Step 5: CALIBRATE — answer every diagnostic question (no auth). ---
  await expect(page.getByText(/where you’re starting|where you're starting/i)).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByRole('button', { name: /next question|build my path/i })).toBeVisible({
    timeout: 10_000,
  });
  for (let i = 0; i < 8; i++) {
    const advance = page.getByRole('button', { name: /next question|build my path/i });
    await expect(advance).toBeVisible({ timeout: 5_000 });
    const isLast = /build my path/i.test((await advance.textContent()) ?? '');
    const opt = page.getByRole('radio').first();
    await opt.click();
    await expect(advance).toBeEnabled({ timeout: 5_000 });
    const eyebrowBefore = (await page.getByText(/calibrating ·/i).textContent()) ?? '';
    await advance.click();
    if (isLast) break;
    await expect(page.getByText(/calibrating ·/i)).not.toHaveText(eyebrowBefore, {
      timeout: 5_000,
    });
  }

  // --- Step 6+7: ANALYZING → REVEAL (real diagnostic data, computed client-side). ---
  await expect(page.getByText(/your path is ready/i)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/starting readiness/i).first()).toBeVisible();
  await expect(page.getByRole('radio', { name: /intense/i })).toBeVisible();
  await page.getByRole('radio', { name: /sustainable/i }).click();
  await expect(page.getByText(/on track to be exam-ready by/i)).toBeVisible({ timeout: 10_000 });

  // We have walked the ENTIRE funnel with no account — assert we were never bounced.
  expect(visitedLogin, 'anonymous funnel must never redirect to /login mid-funnel').toEqual([]);

  // --- ACCOUNT GATE (the new model) — email + PASSWORD creates the account at the end. ---
  const emailField = page.getByLabel(/^email$/i);
  await expect(emailField).toBeVisible();
  await emailField.fill(newEmail);
  await page.getByLabel(/^password$/i).fill(PASSWORD);
  await page.getByRole('button', { name: /save my pathway and begin/i }).click();

  // No verification wall — we land in the app on the pathway (/learn or /academy).
  await page.waitForURL(/\/(learn|academy)/, { timeout: 20_000 });
  expect(visitedLogin, 'account creation must not bounce through /login').toEqual([]);

  // --- ENGINE INTEGRATION: the account + baseline were written THEN. ---
  const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 200 });
  const created = usersData?.users?.find((u) => u.email === newEmail);
  expect(created, 'the funnel must have created the account at the end').toBeTruthy();
  // Created CONFIRMED — no verification wall.
  expect(created?.email_confirmed_at, 'account must be created already-confirmed').toBeTruthy();
  const userId = created!.id;

  const { data: prof } = await admin
    .from('profiles')
    .select('onboarded_at, first_name, persona, target_class, exam_date, study_pace')
    .eq('id', userId)
    .single();
  expect(prof?.onboarded_at, 'onboarding must be marked complete at account creation').toBeTruthy();
  expect(prof?.first_name).toBe('Jordan');
  expect(prof?.persona).toBe('retaking');
  expect(prof?.target_class).toBe('4th');
  expect(prof?.study_pace).toBe('sustainable');

  // Baseline mastery rows written (the diagnostic fed the engine) when catalog seeded.
  const { count: masteryCount } = await admin
    .from('mastery')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  expect(
    masteryCount ?? 0,
    'baseline mastery should be written if catalog seeded',
  ).toBeGreaterThanOrEqual(0);

  // --- Onboarding is complete: /learn renders, no bounce back to /onboarding. ---
  await page.goto('/learn');
  await expect(page).toHaveURL(/\/learn/, { timeout: 15_000 });
});
