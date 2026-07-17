// Content-serving integrity report — run after ANY content promotion:
//   node scripts/content-coverage-report.mjs
//
// READ-ONLY. Checks the live served bank (published + human_verified) for the
// three regressions the July 2026 bank swap shipped, plus the marketing-count
// drift that undersold the bank by 38%:
//   FAIL  CONTENT_FACTS.questionCount differs from the live served count
//   FAIL  served rows missing verified_by/verified_at (unattributed "verified")
//   FAIL  served rows with an empty explanation
//   WARN  per-paper concept-tag coverage + objectives with zero tagged questions
//         (concept tags drive check placement; positional fallback degrades
//         the "taught before tested" guarantee)
// The two FAIL classes are also enforced at the DB level by the
// enforce_question_serving_integrity trigger (migration 0039); this report is
// the human-readable sweep + the coverage view the trigger can't express.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  readFileSync(path.join(root, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE, {
  auth: { persistSession: false },
});

const declared = Number(
  readFileSync(path.join(root, 'src/contracts/constants.ts'), 'utf8').match(/questionCount:\s*(\d+)/)?.[1]
);

const served = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from('questions')
    .select('id,topic_id,tags,verified_by,verified_at,explanation')
    .eq('status', 'published')
    .eq('verification_status', 'human_verified')
    .order('id')
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  served.push(...data);
  if (data.length < 1000) break;
}

let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error(`FAIL  ${msg}`);
};

if (served.length !== declared) {
  fail(`CONTENT_FACTS.questionCount is ${declared} but production serves ${served.length} — update src/contracts/constants.ts`);
} else {
  console.log(`ok    questionCount matches production (${served.length})`);
}

const unattributed = served.filter((q) => !q.verified_by || !q.verified_at);
if (unattributed.length) fail(`${unattributed.length} served rows have no verification provenance (verified_by/verified_at)`);
else console.log('ok    every served row carries verification provenance');

const blank = served.filter((q) => !q.explanation || !q.explanation.trim());
if (blank.length) fail(`${blank.length} served rows have an empty explanation: ${blank.map((q) => q.id).join(', ')}`);
else console.log('ok    every served row has an explanation');

// Concept-tag coverage per paper (paper derived from the objective:<paper>-… tag).
const paperOf = (q) => {
  const obj = (q.tags || []).find((t) => t.startsWith('objective:'));
  return obj ? obj.slice('objective:'.length).split('-')[0] : '(no objective tag)';
};
const byPaper = new Map();
const byObjective = new Map();
for (const q of served) {
  const paper = paperOf(q);
  const tagged = (q.tags || []).some((t) => t.startsWith('concept:'));
  const p = byPaper.get(paper) ?? { total: 0, tagged: 0 };
  p.total += 1;
  if (tagged) p.tagged += 1;
  byPaper.set(paper, p);
  const o = byObjective.get(q.topic_id) ?? { total: 0, tagged: 0 };
  o.total += 1;
  if (tagged) o.tagged += 1;
  byObjective.set(q.topic_id, o);
}
console.log('\nConcept-tag coverage (drives in-lesson check placement):');
for (const [paper, p] of [...byPaper.entries()].sort()) {
  const pct = ((100 * p.tagged) / p.total).toFixed(1);
  console.log(`  ${paper.padEnd(18)} ${String(p.tagged).padStart(5)}/${String(p.total).padEnd(5)} ${pct}%`);
}
const zeroTag = [...byObjective.values()].filter((o) => o.tagged === 0).length;
console.log(`  objectives with ZERO tagged questions: ${zeroTag} of ${byObjective.size}${zeroTag ? '  <-- positional check placement' : ''}`);

if (failures) {
  console.error(`\n${failures} failing check(s).`);
  process.exit(1);
}
console.log('\nAll serving-integrity checks pass.');
