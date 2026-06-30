// Promote a user to admin (so they can reach /admin + the emergency stop).
//
// The 0023/0024 RLS triggers block normal users from making themselves admin, so
// the FIRST admin must be minted with the service role — that's what this does.
//
// Usage (from the project root, with .env.local filled in):
//   node scripts/make-admin.mjs you@example.com
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/make-admin.mjs <email>');
  process.exit(1);
}

const env = {};
const raw = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
for (const line of raw.split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

let userId = null;
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  const u = data.users.find((x) => (x.email ?? '').toLowerCase() === email.toLowerCase());
  if (u) {
    userId = u.id;
    break;
  }
  if (data.users.length < 200) break;
}
if (!userId) {
  console.error(`No account found for ${email}. Sign up first, then re-run this.`);
  process.exit(1);
}

const { error } = await db.from('profiles').update({ role: 'admin' }).eq('id', userId);
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(`OK — ${email} is now an admin. Open /admin (or the account menu -> Admin).`);
