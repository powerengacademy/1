/* eslint-disable no-console */
// One-off: apply supabase/migrations/0014_onboarding_redesign.sql to the live DB
// using SUPABASE_DB_URL from .env.local. Idempotent (ADD COLUMN IF NOT EXISTS),
// so it is safe to re-run. Not part of the app build.
import { readFileSync } from 'node:fs';
import pkg from 'pg';

const { Client } = pkg;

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

const sql = readFileSync('supabase/migrations/0014_onboarding_redesign.sql', 'utf8');

const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

const run = async () => {
  await client.connect();
  await client.query(sql);
  console.log('Migration applied.');

  const check = await client.query(
    `select table_name, column_name
       from information_schema.columns
      where (table_name = 'profiles' and column_name in ('first_name','persona','study_pace'))
         or (table_name = 'email_subscribers' and column_name in
             ('target_class','diagnostic_readiness','target_date','study_pace','persona','stopped_at','consent'))
      order by table_name, column_name;`,
  );
  console.log('Columns now present:');
  for (const r of check.rows) console.log(`  ${r.table_name}.${r.column_name}`);
  await client.end();
};

run().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
