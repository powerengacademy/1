import { test, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

/**
 * Fresh-account onboarding entry — a brand-new "Start free" user signing in lands
 * in the unified /onboarding journey and the first step (the aspiration welcome)
 * is actionable. The full step-by-step walk lives in onboarding-redesign.spec.ts;
 * this guards the entry + the "signup never silently does nothing" contract the
 * founder reported.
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
const PASSWORD = 'Fresh-Passw0rd1!';
let admin: SupabaseClient;
let userId = '';
let email = '';
const createdEmails: string[] = [];

test.beforeAll(async () => {
  test.skip(
    !env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY,
    'needs Supabase service role',
  );
  admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  email = `e2e-fresh-${Date.now()}@powerengacademy.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: 'Fresh Walker' },
  });
  if (error) throw error;
  userId = data.user!.id;
});

test.afterAll(async () => {
  if (!admin) return;
  if (userId) await admin.auth.admin.deleteUser(userId).catch(() => undefined);
  // Clean up any users created by the real-signup walk.
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of data?.users ?? []) {
    if (u.email && createdEmails.includes(u.email)) {
      await admin.auth.admin.deleteUser(u.id).catch(() => undefined);
    }
  }
});

test('fresh account: sign in lands in the onboarding journey, welcome is actionable', async ({
  page,
}) => {
  // Sign in as the brand-new account.
  await page.goto('/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  // A new account is routed into the unified onboarding journey.
  await page.waitForURL(/\/onboarding/, { timeout: 20_000 });

  // The aspiration welcome captures a name and the primary action enables on input.
  const nameInput = page.getByLabel(/first name/i);
  await expect(nameInput).toBeVisible();
  const begin = page.getByRole('button', { name: /let’s begin|let's begin/i });
  await expect(begin).toBeDisabled();
  await nameInput.fill('Casey');
  await expect(begin).toBeEnabled();

  // Advancing must actually move the journey forward (no silent dead-end).
  await begin.click();
  await expect(page.getByText(/good to meet you, casey/i)).toBeVisible({ timeout: 15_000 });
});

test('Start Free: /signup always surfaces a visible outcome (never silently nothing)', async ({
  page,
}) => {
  // The founder's class of complaint is "I click and nothing happens." This
  // asserts the signup submit ALWAYS produces a visible result — a redirect into
  // onboarding, a "check your email" status, OR a validation/error callout — and
  // never silently dead-ends. (This project requires email confirmation, so a
  // real submit returns the "check your email" status; see the founder LOG for
  // the immediate-start gap, which is an auth/config decision.)
  const signupEmail = `e2e-signup-${Date.now()}@powerengacademy.test`;
  createdEmails.push(signupEmail);

  await page.goto('/signup');
  await page.fill('input[name=fullName], input[autocomplete=name]', 'Signup Walker');
  await page.fill('input[type=email]', signupEmail);
  await page.fill('input[type=password]', PASSWORD);
  await page.getByRole('button', { name: /create account/i }).click();

  const outcome = await Promise.race([
    page.waitForURL(/\/onboarding/, { timeout: 15_000 }).then(() => 'routed' as const),
    page
      .locator('[role=status], [role=alert]')
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => 'message' as const),
  ]).catch(() => 'silent' as const);

  expect(outcome, 'signup must never silently do nothing').not.toBe('silent');
});
