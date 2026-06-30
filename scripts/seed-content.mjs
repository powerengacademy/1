import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

/**
 * Content loader for the curriculum pilot. Reads agent-authored JSON files and
 * writes lessons + questions into Supabase via the service role, idempotently per
 * objective. Everything is written status=draft / verification_status=draft.
 *
 * Acts as the automated guard BACKSTOP at load time (complements the authoring
 * agents' own claim-to-citation / answer re-derivation / calculation checks):
 * it rejects questions whose answer_index is out of range, whose options are
 * malformed, or whose explanation carries no source citation — those are flagged
 * and skipped rather than saved.
 *
 * Usage:  node scripts/seed-content.mjs <dir-or-file> [more...]
 * JSON shape:
 *   { "items": [ { "objectiveSlug": "4a-a-obj-1",
 *       "lesson": { "title", "summary", "body", "est_minutes" },
 *       "questions": [ { "stem","options":[...],"answer_index",
 *           "explanation","difficulty":"easy|medium|hard","difficulty_value":1-5,
 *           "cognitive":"recall|comprehension|application|analysis" } ] } ] }
 */

const DIFF = new Set(['easy', 'medium', 'hard']);

function loadEnv() {
  const t = readFileSync('.env.local', 'utf8');
  const o = {};
  for (const line of t.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) o[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return o;
}

/** Pure validation of one question. Returns an array of problem strings (empty = ok). */
export function checkQuestion(q) {
  const errs = [];
  if (!q || typeof q.stem !== 'string' || q.stem.trim().length < 8) errs.push('stem missing/too short');
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6)
    errs.push('options must be 2-6');
  else if (q.options.some((o) => typeof o !== 'string' || !o.trim())) errs.push('empty option');
  if (!Number.isInteger(q.answer_index) || q.answer_index < 0 || (Array.isArray(q.options) && q.answer_index >= q.options.length))
    errs.push('answer_index out of range');
  if (typeof q.explanation !== 'string' || q.explanation.trim().length < 12) errs.push('explanation missing');
  else if (!/source/i.test(q.explanation)) errs.push('no source citation in explanation');
  if (!DIFF.has(q.difficulty)) errs.push('bad difficulty');
  if (!Number.isInteger(q.difficulty_value) || q.difficulty_value < 1 || q.difficulty_value > 5)
    errs.push('difficulty_value 1-5');
  return errs;
}

export function checkLesson(l) {
  const errs = [];
  if (!l || typeof l.title !== 'string' || !l.title.trim()) errs.push('lesson title missing');
  if (typeof l.body !== 'string' || l.body.trim().length < 200) errs.push('lesson body too short');
  else if (!/source/i.test(l.body)) errs.push('no source citation in lesson body');
  return errs;
}

function collectFiles(args) {
  const files = [];
  for (const a of args) {
    let stat;
    try { stat = readdirSync(a); } catch { files.push(a); continue; }
    for (const f of stat) if (f.endsWith('.json')) files.push(join(a, f));
  }
  return files;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) { console.error('usage: seed-content.mjs <dir-or-file>...'); process.exit(2); }
  const e = loadEnv();
  const db = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const courses = (await db.from('courses').select('id,class_level')).data || [];
  if (!courses.length) throw new Error('no courses found — seed structure first');
  const classById = new Map(courses.map((c) => [c.id, c.class_level]));

  let lessons = 0, questions = 0, skipped = 0;
  const flags = [];
  // Safety: a re-run must NOT silently destroy human-verified content (delete + re-insert as
  // draft => non-servable in prod, dropping paying users to the empty state). Topics that
  // already hold verified questions are skipped unless --force is explicitly passed.
  const force = process.argv.includes('--force');

  for (const file of collectFiles(args)) {
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    for (const item of doc.items || []) {
      const t = (await db.from('topics').select('id,course_id').eq('slug', item.objectiveSlug).maybeSingle()).data;
      if (!t) { flags.push(`${item.objectiveSlug}: topic not found`); continue; }
      const classLevel = classById.get(t.course_id);

      const verifiedCount =
        (await db
          .from('questions')
          .select('id', { count: 'exact', head: true })
          .eq('topic_id', t.id)
          .eq('verification_status', 'human_verified')).count ?? 0;
      if (verifiedCount > 0 && !force) {
        flags.push(`${item.objectiveSlug}: SKIPPED — ${verifiedCount} human_verified question(s) already exist (pass --force to overwrite)`);
        skipped++;
        continue;
      }

      await db.from('questions').delete().eq('topic_id', t.id);
      await db.from('lessons').delete().eq('topic_id', t.id);

      if (item.lesson) {
        const le = checkLesson(item.lesson);
        if (le.length) { flags.push(`${item.objectiveSlug} lesson: ${le.join(', ')}`); }
        else {
          const r = await db.from('lessons').insert({
            topic_id: t.id,
            slug: `${item.objectiveSlug}-lesson`,
            title: item.lesson.title,
            summary: item.lesson.summary ?? null,
            body: item.lesson.body,
            est_minutes: item.lesson.est_minutes ?? null,
            status: 'draft',
          });
          if (r.error) flags.push(`${item.objectiveSlug} lesson insert: ${r.error.message}`);
          else lessons++;
        }
      }

      const good = [];
      for (const q of item.questions || []) {
        const qe = checkQuestion(q);
        if (qe.length) { skipped++; flags.push(`${item.objectiveSlug} Q "${(q.stem || '').slice(0, 40)}…": ${qe.join(', ')}`); continue; }
        good.push({
          topic_id: t.id,
          course_id: t.course_id,
          class_level: classLevel,
          stem: q.stem,
          options: q.options,
          answer_index: q.answer_index,
          explanation: q.explanation,
          difficulty: q.difficulty,
          difficulty_value: q.difficulty_value,
          tags: ['objective:' + item.objectiveSlug, 'cognitive:' + (q.cognitive || 'application'), 'source:panglobal'],
          verification_status: 'draft',
          status: 'draft',
        });
      }
      if (good.length) {
        const r = await db.from('questions').insert(good);
        if (r.error) flags.push(`${item.objectiveSlug} questions insert: ${r.error.message}`);
        else questions += good.length;
      }
    }
  }

  console.log(JSON.stringify({ lessons, questions, skipped, flagged: flags.length }));
  if (flags.length) console.log('FLAGS:\n' + flags.map((f) => '  - ' + f).join('\n'));
}

// Only run when invoked directly (so the validators can be imported by tests).
if (process.argv[1] && process.argv[1].endsWith('seed-content.mjs')) {
  main().then(() => console.log('OK')).catch((err) => { console.error('FAILED:', err.message); process.exit(1); });
}
