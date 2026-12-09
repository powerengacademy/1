/**
 * Exports the older question-bank papers (published lessons and questions in the live database)
 * into the learner app's content format, so every paper runs in the same app as 3A2.
 *
 *   npx vite-node scripts/build-legacy-content.ts            # every legacy paper
 *   npx vite-node scripts/build-legacy-content.ts 3B1 4A     # just these
 *
 * Writes src/modules/coach-app/data/<CODE>/ (index.json, chN.lessons.json, chN.questions.json,
 * chapters.ts) and regenerates data/papers.ts + data/text-files.ts from the folders present.
 *
 * Mapping (spec 2026-12-08 §3):
 *   section (root topic, "13. Boilers")  → chapter, weighted by the SOPEEC section counts
 *   objective (child topic)              → lesson, taught from its published lesson text
 *   that text, cut at its headings or every ~2,000 characters → topics (beats)
 *   each published question             → the topic whose text it matches best
 * A topic left with no question is folded into its neighbour, so every topic can be checked.
 * Re-run whenever the bank changes. Needs SUPABASE_DB_URL in .env.local.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error pg ships no type declarations in this repo; the client is typed as Db below.
import pgModule from 'pg';
import { sectionKeyFromTitle, sectionWeightFraction } from '../src/modules/learning/weightings';
import { PAPERS } from '../src/modules/papers';

interface Db { connect(): Promise<void>; query<T>(sql: string, args?: unknown[]): Promise<{ rows: T[] }>; end(): Promise<void> }
const pg = pgModule as { Client: new (o: { connectionString?: string; ssl: { rejectUnauthorized: boolean } }) => Db };

const DATA = join(process.cwd(), 'src/modules/coach-app/data');
const TARGET_CHARS = 2000;
/** Most topics in one lesson: longer objectives are taught as parts, so a sitting has an end. */
const MAX_LESSON_TOPICS = 8;
const QUESTION_SECONDS = 60;
const READ_CHARS_PER_SECOND = 17;

const env: Record<string, string> = {};
for (const l of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]!] = m[2]!.trim().replace(/^["']|["']$/g, '');
}

interface TopicRow { id: string; parent_topic_id: string | null; title: string; sort_order: number }
interface LessonRow { topic_id: string; title: string; summary: string | null; body: string; sort_order: number }
interface QuestionRow { id: string; topic_id: string; stem: string; options: string[]; answer_index: number; explanation: string | null; tags: string[] | null }

/* ------------------------------------------------------------------ text helpers */

const STOP = new Set('the a an of to and or in on for is are be by with as at from that this which what when it its into than then not no can will was were has have does do how why your you'.split(' '));
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

/** "**Single-acting vs double-acting — settle this first.** A single…" → "Single-acting vs double-acting" */
function leadTitle(md: string): string | null {
  const h = md.match(/^#{1,4}\s+(.+)$/m);
  if (h) return h[1]!.trim();
  const b = md.match(/^\*\*([^*]{4,90}?)[.:]?\*\*/);
  if (b) return b[1]!.replace(/\s+[—–-]\s+.*$/, '').trim();
  return null;
}

/** Cut a lesson into teachable parts: at its headings, else at paragraph breaks every ~2,000 chars. */
function cut(body: string): string[] {
  const text = body.replace(/\r\n/g, '\n').trim();
  const byHeading = text.split(/\n(?=#{2,3}\s)/).map((s) => s.trim()).filter(Boolean);
  const parts = byHeading.length > 1 ? byHeading : [text];
  const out: string[] = [];
  for (const part of parts) {
    if (part.length <= TARGET_CHARS * 1.5) { out.push(part); continue; }
    let cur = '';
    for (const para of part.split(/\n\s*\n/)) {
      if (cur && cur.length + para.length > TARGET_CHARS) { out.push(cur.trim()); cur = ''; }
      cur += (cur ? '\n\n' : '') + para;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  // A tiny tail (a one-line heading or closing sentence) rides with the part before it.
  return out.reduce<string[]>((acc, p) => {
    if (acc.length && p.length < 300) acc[acc.length - 1] += `\n\n${p}`;
    else acc.push(p);
    return acc;
  }, []);
}

/* ------------------------------------------------------------------ export one paper */

async function exportPaper(db: Db, code: string): Promise<{ chapters: number; lessons: number; beats: number; questions: number }> {
  const topics = (await db.query<TopicRow>(
    `select t.id, t.parent_topic_id, t.title, t.sort_order from topics t join papers p on p.id = t.paper_id where p.code = $1`, [code])).rows;
  const lessonRows = (await db.query<LessonRow>(
    `select l.topic_id, l.title, l.summary, l.body, l.sort_order from lessons l join topics t on t.id = l.topic_id
       join papers p on p.id = t.paper_id where p.code = $1 and l.status = 'published'`, [code])).rows;
  const questionRows = (await db.query<QuestionRow>(
    `select q.id, q.topic_id, q.stem, q.options, q.answer_index, q.explanation, q.tags from questions q join topics t on t.id = q.topic_id
       join papers p on p.id = t.paper_id where p.code = $1 and q.status = 'published' order by q.created_at, q.id`, [code])).rows;

  const roots = topics.filter((t) => !t.parent_topic_id).sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
  const kidsOf = (id: string) => topics.filter((t) => t.parent_topic_id === id).sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));

  const out = rmAndMake(code);
  const course = { paperId: code, chapters: [] as unknown[], objectives: [] as unknown[], beats: [] as Beat[], questions: [] as unknown[] };
  const beatTitles: Record<string, string> = {};
  const answers: Record<string, string> = {};
  const lessons: unknown[] = [];
  const versions: Record<string, string> = {};
  const chapterFiles: string[] = [];
  let beatOrder = 0;

  // Chapter weights: SOPEEC section counts, normalized over the sections that have questions.
  const sectionQs = (root: TopicRow) => questionRows.filter((q) => kidsOf(root.id).some((k) => k.id === q.topic_id) || q.topic_id === root.id).length;
  const live = roots.filter((r) => sectionQs(r) > 0);
  const raw = (r: TopicRow) => { const key = sectionKeyFromTitle(r.title); return (key ? sectionWeightFraction(code, key) : null) ?? 1 / live.length; };
  const totalRaw = live.reduce((n, r) => n + raw(r), 0) || 1;

  live.forEach((root, ci) => {
    const chId = `ch${ci + 1}`;
    const chWeight = raw(root) / totalRaw;
    const chTitle = root.title.replace(/^[A-Z0-9]{1,3}[.)]\s+/, '').trim();
    course.chapters.push({ id: chId, title: chTitle, order: ci + 1, weight: chWeight });
    const lessonText: { beats: Record<string, string>; intros: Record<string, string> } = { beats: {}, intros: {} };
    const questionText: Record<string, unknown> = {};
    const chBeats: Beat[] = [];
    let lessonNo = 0;

    for (const kid of kidsOf(root.id)) {
      const row = lessonRows.filter((l) => l.topic_id === kid.id).sort((a, b) => a.sort_order - b.sort_order)[0];
      const qs = questionRows.filter((q) => q.topic_id === kid.id);
      if (!row || !qs.length) continue; // nothing to teach and check here
      const objectiveId = `${chId}-o${kid.sort_order}-${kid.id.slice(0, 6)}`;
      course.objectives.push({ id: objectiveId, chapterId: chId, title: kid.title, order: course.objectives.length + 1 });

      // Parts → beats, each question to the part it matches best.
      let parts = cut(row.body).map((md) => ({ md, words: words(md), qs: [] as QuestionRow[] }));
      for (const q of qs) {
        const qw = words(`${q.stem} ${q.options[q.answer_index] ?? ''} ${q.explanation ?? ''}`);
        let best = 0, score = -1;
        parts.forEach((p, i) => { let s = 0; for (const w of qw) if (p.words.has(w)) s++; if (s > score) { score = s; best = i; } });
        parts[best]!.qs.push(q);
      }
      // Fold question-less parts into the part before (or after, for the first).
      parts = parts.reduce<typeof parts>((acc, p) => {
        if (!p.qs.length && acc.length) { const prev = acc[acc.length - 1]!; prev.md += `\n\n${p.md}`; return acc; }
        acc.push(p);
        return acc;
      }, []);
      while (parts.length > 1 && !parts[0]!.qs.length) { parts[1]!.md = `${parts[0]!.md}\n\n${parts[1]!.md}`; parts.shift(); }

      const beatIds: string[] = [];
      const firstLesson = lessonNo + 1;
      parts.forEach((p, pi) => {
        const beatId = `${chId}-${objectiveId.split('-').slice(1).join('-')}-b${pi + 1}`;
        beatIds.push(beatId);
        beatTitles[beatId] = leadTitle(p.md) ?? (parts.length > 1 ? `${kid.title} (part ${pi + 1})` : kid.title);
        lessonText.beats[beatId] = p.md;
        const factIds = p.qs.map((q) => `${beatId}:${q.id.slice(0, 8)}`);
        const beat: Beat = {
          id: beatId, chapterId: chId, objectiveId, order: ++beatOrder, factIds, weight: 0,
          learnSeconds: Math.max(20, Math.round(p.md.length / READ_CHARS_PER_SECOND)),
        };
        chBeats.push(beat);
        p.qs.forEach((q, qi) => {
          const label = (i: number) => String.fromCharCode(97 + i);
          course.questions.push({ id: q.id, beatId, factIds: [factIds[qi]!], kind: 'recall', expectedSeconds: QUESTION_SECONDS });
          answers[q.id] = label(q.answer_index);
          questionText[q.id] = {
            stem: q.stem,
            options: q.options.map((text, i) => ({ label: label(i), text })),
            correct: label(q.answer_index),
            explanation: q.explanation ?? '',
            why: {},
            reference: null,
            safetyCritical: (q.tags ?? []).some((t) => /safety/i.test(t)),
          };
        });
      });
      // Lessons of at most MAX_LESSON_TOPICS topics, evenly sized ("Part 1 of 3").
      const nParts = Math.ceil(beatIds.length / MAX_LESSON_TOPICS);
      const per = Math.ceil(beatIds.length / nParts);
      for (let k = 0; k < nParts; k++) {
        lessonNo += 1;
        const lessonId = `${chId}-l${lessonNo}`;
        const title = nParts > 1 ? `${kid.title} (part ${k + 1} of ${nParts})` : kid.title;
        if (row.summary && lessonNo === firstLesson) lessonText.intros[lessonId] = row.summary;
        lessons.push({ id: lessonId, chapterId: chId, order: lessonNo, title, pages: '', beatIds: beatIds.slice(k * per, (k + 1) * per) });
      }
    }

    // Beat weights: the chapter's share spread by how many questions each beat carries.
    const chQs = chBeats.reduce((n, b) => n + b.factIds.length, 0) || 1;
    for (const b of chBeats) b.weight = chWeight * (b.factIds.length / chQs);
    course.beats.push(...chBeats);

    const lessonsJson = JSON.stringify(lessonText);
    const questionsJson = JSON.stringify(questionText);
    writeFileSync(join(out, `${chId}.lessons.json`), lessonsJson);
    writeFileSync(join(out, `${chId}.questions.json`), questionsJson);
    versions[chId] = createHash('sha1').update(lessonsJson + questionsJson).digest('hex').slice(0, 10);
    chapterFiles.push(chId);
  });

  const index = {
    status: 'legacy-bank', format: 'legacy', paperId: code, versions, course, beatTitles, figures: {}, answers, lessons,
  };
  writeFileSync(join(out, 'index.json'), JSON.stringify(index));
  writeFileSync(join(out, 'chapters.ts'), [
    '// Generated by scripts/build-legacy-content.ts. The chapter text files, loaded on demand by the server.',
    'export const CHAPTER_FILES: Record<string, { lessons: () => Promise<{ default: unknown }>; questions: () => Promise<{ default: unknown }> }> = {',
    ...chapterFiles.map((ch) => `  ${ch}: { lessons: () => import('./${ch}.lessons.json'), questions: () => import('./${ch}.questions.json') },`),
    '};', '',
  ].join('\n'));
  return { chapters: course.chapters.length, lessons: lessons.length, beats: course.beats.length, questions: course.questions.length };
}

interface Beat { id: string; chapterId: string; objectiveId: string; order: number; factIds: string[]; weight: number; learnSeconds: number }

function rmAndMake(code: string): string {
  const dir = join(DATA, code);
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** data/papers.ts (client loaders) and data/text-files.ts (server text), from the folders present. */
function writeRegistries() {
  const codes = readdirSync(DATA, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(DATA, d.name, 'index.json')))
    .map((d) => d.name).sort();
  writeFileSync(join(DATA, 'papers.ts'), [
    '/**',
    ' * Which papers have learner-app content, and how to load each one\'s index (its own chunk).',
    ' * Client-safe: indexes hold titles, figures and answer keys, never topic or question text',
    ' * (that stays behind /api/coach/text; see text-files.ts). Generated by scripts/build-legacy-content.ts.',
    ' */',
    'export const PAPER_LOADERS: Record<string, () => Promise<{ default: unknown }>> = {',
    ...codes.map((c) => `  '${c}': () => import('./${c}/index.json'),`),
    '};', '',
  ].join('\n'));
  writeFileSync(join(DATA, 'text-files.ts'), [
    "import 'server-only';",
    '/** The chapter text files of each paper, read only by /api/coach/text (signed-in learners). Generated by scripts/build-legacy-content.ts. */',
    ...codes.map((c) => `import { CHAPTER_FILES as P${c} } from './${c}/chapters';`),
    '',
    'export type ChapterFiles = Record<string, { lessons: () => Promise<{ default: unknown }>; questions: () => Promise<{ default: unknown }> }>;',
    '',
    'export const TEXT_FILES: Record<string, ChapterFiles> = {',
    ...codes.map((c) => `  '${c}': P${c},`),
    '};', '',
  ].join('\n'));
  return codes;
}

async function main() {
  const asked = process.argv.slice(2).map((s) => s.toUpperCase());
  const legacy = PAPERS.filter((p) => p.status === 'legacy').map((p) => p.code);
  const codes = asked.length ? asked.filter((c) => legacy.includes(c)) : legacy;
  const db = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    for (const code of codes) console.log(code, await exportPaper(db, code));
  } finally {
    await db.end();
  }
  console.log('papers with content:', writeRegistries().join(', '));
}

void main();
