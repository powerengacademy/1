// Content lint — bank-wide defect scan. READ-ONLY. Run any time; wire into
// the promotion routine alongside content-coverage-report.mjs.
//   node scripts/content-lint.mjs            summary counts
//   node scripts/content-lint.mjs --samples  + up to 8 offending rows per rule
//
// Rules (each surfaced by the 2026-07-17 hands-on walk):
//   positional-reference  explanation/stem refers to an option by POSITION
//                         ("the fourth", "option D", "the last option") — but
//                         options are shuffled per serve (lib/option-order),
//                         so positional prose is wrong for most learners.
//   source-leakage        stem leaks authoring scaffolding ("in this lesson",
//                         "the source's worked example") — breaks the
//                         exam-sim illusion; stems must stand alone.
//   ascii-multiplication  " x " between numbers/variables where × is meant.
//   unit-notation-drift   ASCII unit exponents (m2, m/s2, N/m2, kg/m3) mixed
//                         with the unicode forms used elsewhere.
// Zero rows is the goal for positional-reference and source-leakage; the two
// notation rules are handled at render time by lib/technical-text but are
// reported here so the bank can converge at the source too.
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
const showSamples = process.argv.includes('--samples');

const rows = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from('questions')
    .select('id,stem,options,explanation,topic_id')
    .eq('status', 'published')
    .eq('verification_status', 'human_verified')
    .order('id')
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  rows.push(...data);
  if (data.length < 1000) break;
}

const RULES = {
  'positional-reference': (q) => {
    const t = `${q.explanation ?? ''}`;
    return (
      /\b(the|The)\s+(first|second|third|fourth|last)\s+(option|answer|choice|one\b)/.test(t) ||
      /\b[Oo]ption\s+[A-D]\b/.test(t) ||
      /\b[Aa]nswer\s+[A-D]\b/.test(t) ||
      /\b(the|The)\s+(first|second|third|fourth)\s+is\b/.test(t)
    );
  },
  'source-leakage': (q) => {
    const t = `${q.stem ?? ''}`;
    return /\b(in this lesson|this lesson's|the source's|per the source\b|the textbook's worked|as used in the (source|lesson)|the worked example (above|in this))/i.test(t);
  },
  'ascii-multiplication': (q) => {
    const t = `${q.stem ?? ''} ${(q.options ?? []).join(' ')} ${q.explanation ?? ''}`;
    return /[0-9)]\s+x\s+[0-9(]/.test(t) || /=\s*[A-Za-z]+\s+x\s+[A-Za-z]+/.test(t);
  },
  'unit-notation-drift': (q) => {
    const t = `${q.stem ?? ''} ${(q.options ?? []).join(' ')} ${q.explanation ?? ''}`;
    return /\b(m\/s2|m2\b|m3\b|N\/m2|kg\/m3|mm2\b|cm2\b)\b/.test(t);
  },
};

let failed = 0;
for (const [rule, test] of Object.entries(RULES)) {
  const hits = rows.filter(test);
  const pct = ((100 * hits.length) / rows.length).toFixed(1);
  console.log(`${rule.padEnd(24)} ${String(hits.length).padStart(5)} / ${rows.length}  (${pct}%)`);
  if (rule === 'positional-reference' || rule === 'source-leakage') failed += hits.length;
  if (showSamples) {
    for (const q of hits.slice(0, 8)) {
      const field = rule === 'source-leakage' ? q.stem : (q.explanation ?? q.stem);
      console.log(`    ${q.id}  ${String(field).slice(0, 140).replace(/\s+/g, ' ')}`);
    }
  }
}
console.log(
  failed
    ? `\n${failed} rows hit the two content-integrity rules (positional-reference / source-leakage) — these need a content pass.`
    : '\nContent-integrity rules clean.'
);
