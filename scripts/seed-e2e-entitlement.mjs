import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

/**
 * Seed an entitlement for the E2E user so the authenticated walks can exercise the
 * REAL paywalled/RLS path (an active all_access subscription grants every course
 * via has_course_access). Idempotent — keyed on a sentinel stripe_subscription_id.
 *
 * NOTE: this only matters on the production RLS path ONCE content is human-verified
 * + published; today content is draft-only, so the app still serves via founder
 * preview. See docs/FOUNDER_BLOCKERS.md.
 *
 *   node scripts/seed-e2e-entitlement.mjs
 */
const env = {};
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const EMAIL = process.env.E2E_EMAIL ?? 'e2e@powerengacademy.test';
const { data: users, error: uerr } = await admin.auth.admin.listUsers({ perPage: 200 });
if (uerr) throw uerr;
const user = users.users.find((u) => u.email === EMAIL);
if (!user) throw new Error(`E2E user ${EMAIL} not found`);

const periodEnd = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
const { error } = await admin.from('subscriptions').upsert(
  {
    user_id: user.id,
    tier: 'all_access',
    status: 'active',
    stripe_subscription_id: 'e2e-seed-allaccess',
    price_id: 'e2e-seed',
    current_period_end: periodEnd,
  },
  { onConflict: 'stripe_subscription_id' },
);
if (error) throw error;

const { count } = await admin
  .from('subscriptions')
  .select('*', { count: 'exact', head: true })
  .eq('user_id', user.id)
  .in('tier', ['all_access', 'corporate'])
  .in('status', ['active', 'trialing']);
console.log(`Seeded all_access for ${EMAIL}; active all-access/corporate subs = ${count}`);
