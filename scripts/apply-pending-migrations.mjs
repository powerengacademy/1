/* eslint-disable no-console */
// Apply PENDING Supabase migrations (0015–0023) to the live DB via SUPABASE_DB_URL.
// These migration files were applied directly with pg (no schema_migrations history),
// and several are NOT idempotent, so we PROBE each for a representative object and
// apply ONLY the missing ones, in order, STOPPING on the first error.
//
// Usage:  node scripts/apply-pending-migrations.mjs           (probe + apply pending)
//         node scripts/apply-pending-migrations.mjs --check    (probe only, no writes)
import { readFileSync } from 'node:fs';
import pkg from 'pg';

const { Client } = pkg;
const CHECK_ONLY = process.argv.includes('--check');

function loadEnv() {
  const out = {};
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = (m[2] ?? '').trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = loadEnv();
const url = env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL not found in .env.local');
  process.exit(1);
}

// probe: a SQL that returns >=1 row IFF the migration is already applied.
const col = (t, c) => ({
  sql: `select 1 from information_schema.columns where table_schema='public' and table_name=$1 and column_name=$2`,
  params: [t, c],
});
const tbl = (t) => ({
  sql: `select 1 from information_schema.tables where table_schema='public' and table_name=$1`,
  params: [t],
});
const fn = (n) => ({
  sql: `select 1 from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.proname=$1`,
  params: [n],
});
const enumv = (typ, label) => ({
  sql: `select 1 from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname=$1 and e.enumlabel=$2`,
  params: [typ, label],
});
const trig = (n) => ({
  sql: `select 1 from pg_trigger where tgname=$1 and not tgisinternal`,
  params: [n],
});

const MIGRATIONS = [
  { id: '0015', file: '0015_motivation.sql', probe: col('profiles', 'first_lesson_begun') },
  { id: '0016', file: '0016_paper_entitlement.sql', probe: col('enrollments', 'paper_id') },
  { id: '0017', file: '0017_practice_tier_enum.sql', probe: enumv('subscription_tier', 'practice') },
  { id: '0018', file: '0018_practice_questions_rls.sql', probe: fn('has_practice_subscription') },
  { id: '0019', file: '0019_analytics_events.sql', probe: tbl('analytics_events') },
  { id: '0020', file: '0020_rate_limit.sql', probe: tbl('rate_limit_counters') },
  { id: '0021', file: '0021_free_preview_lessons.sql', probe: col('topics', 'preview') },
  { id: '0022', file: '0022_account_integrity.sql', probe: tbl('user_sessions') },
  { id: '0023', file: '0023_secure_profile_role.sql', probe: trig('profiles_guard_role') },
];

const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

const run = async () => {
  await client.connect();
  console.log(CHECK_ONLY ? '— PROBE ONLY (no writes) —\n' : '— APPLY PENDING —\n');

  const pending = [];
  for (const m of MIGRATIONS) {
    const { rows } = await client.query(m.probe.sql, m.probe.params);
    const applied = rows.length > 0;
    console.log(`  ${m.id}  ${applied ? 'already applied ✓' : 'PENDING'}`);
    if (!applied) pending.push(m);
  }

  if (pending.length === 0) {
    console.log('\nNothing to apply — all up to date.');
    await client.end();
    return;
  }
  console.log(`\n${pending.length} pending: ${pending.map((m) => m.id).join(', ')}`);

  if (CHECK_ONLY) {
    await client.end();
    return;
  }

  for (const m of pending) {
    const sql = readFileSync(`supabase/migrations/${m.file}`, 'utf8');
    process.stdout.write(`  applying ${m.id} … `);
    try {
      await client.query(sql);
      // Verify it actually took.
      const { rows } = await client.query(m.probe.sql, m.probe.params);
      if (rows.length === 0) throw new Error('post-apply probe still missing');
      console.log('done ✓');
    } catch (e) {
      console.error(`FAILED on ${m.id}: ${e.message}`);
      console.error('STOPPING — earlier migrations are applied; fix this one before continuing.');
      await client.end();
      process.exit(1);
    }
  }

  console.log('\nAll pending migrations applied.');
  await client.end();
};

run().catch((e) => {
  console.error('CONNECTION/RUN FAILED:', e.message);
  process.exit(1);
});
