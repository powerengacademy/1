import { test, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

/**
 * Sign-out actually clears the session (regression: the account-menu "Sign out"
 * used to be a bare <Link href="/login"> that left the session intact and bounced
 * the user back in). Uses an isolated throwaway onboarded user so signing out
 * can't disturb the shared e2e session.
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
const PASSWORD = 'SignOut-Passw0rd1!';
let admin: SupabaseClient;
let userId = '';
let email = '';

test.beforeAll(async () => {
  test.skip(
    !env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY,
    'needs Supabase service role',
  );
  admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  email = `e2e-signout-${Date.now()}@powerengacademy.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: 'Sign Out' },
  });
  if (error) throw error;
  userId = data.user!.id;
  // Mark onboarded so login lands in the app shell (where the account menu lives).
  await admin
    .from('profiles')
    .update({ target_class: '4th', onboarded_at: new Date().toISOString() })
    .eq('id', userId);
});

test.afterAll(async () => {
  if (admin && userId) await admin.auth.admin.deleteUser(userId).catch(() => undefined);
});

test('sign out clears the session and lands logged-out', async ({ page }) => {
  // Sign in -> the app shell.
  await page.goto('/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/(academy|learn|dashboard)/, { timeout: 20_000 });

  // Open the account menu and sign out.
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: /sign out/i }).click();

  // Sign-out redirects to /login...
  await page.waitForURL(/\/login/, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/login/);

  // ...and the session is actually gone: a protected page bounces back to /login
  // (it would render if the session were still alive).
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/login/);
});
