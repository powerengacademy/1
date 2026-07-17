import 'server-only';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import type { Question } from '@/contracts';
import { SAMPLE_QUESTIONS, SAMPLE_TOPIC_TITLES } from '../sample-bank';
import { resolveContentGate, servableQuestionFilter } from '@/modules/learning';
import { contentClient } from '@/lib/supabase/content';

/**
 * Server-side question loading for the practice/exam/review surfaces.
 *
 * The DB has no seeded content yet (CLAUDE.md §13). We query the REAL bank first
 * — only `human_verified` + `published` questions are ever served to learners
 * (§4.4) — and gracefully fall back to the in-memory demo set when the DB is
 * unconfigured, errors, or returns empty, so the UI flow is always demonstrable.
 * The fallback set is never written back and is flagged to the UI as `isSample`.
 */

type QuestionRow = Database['public']['Tables']['questions']['Row'];

/**
 * Every column `mapQuestionRow` consumes — i.e. the full serving payload.
 * Selecting this explicit list instead of `*` costs nothing today (the table has
 * no other columns) but keeps any FUTURE wide column (an embedding, source
 * notes, review transcripts) out of the hot serving/grading fetches by default.
 * The parity test in questions.test.ts pins this list to the generated Row type.
 */
export const QUESTION_ROW_COLUMNS =
  'id, topic_id, course_id, class_level, stem, options, answer_index, explanation, difficulty, difficulty_value, tags, verification_status, verified_by, verified_at, author_id, status, locale, created_at, updated_at';

/**
 * Batch size for `.in('id', ...)` lookups. PostgREST filters travel in the URL,
 * so a large id set (an SRS backlog, a 100-question mock submission) must be
 * split into bounded batches rather than one unbounded query string.
 */
const ID_BATCH_SIZE = 100;

/** Split ids into `.in()`-sized batches (pure; deduplicates, preserves order). */
export function chunkIds(ids: readonly string[], size: number = ID_BATCH_SIZE): string[][] {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return [];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += size) batches.push(unique.slice(i, i + size));
  return batches;
}

/** The concept a question checks, parsed from a `concept:<key>` tag (audit S3). */
function conceptTagFromTags(tags: string[]): string | null {
  const t = tags.find((x) => x.startsWith('concept:'));
  return t ? t.slice('concept:'.length).trim() || null : null;
}

/** Map a snake_case DB row to the camelCase domain Question (data boundary). */
export function mapQuestionRow(row: QuestionRow): Question {
  return {
    id: row.id,
    topicId: row.topic_id,
    courseId: row.course_id,
    classLevel: row.class_level,
    stem: row.stem,
    options: Array.isArray(row.options) ? (row.options as string[]) : [],
    answerIndex: row.answer_index,
    explanation: row.explanation,
    difficulty: row.difficulty,
    difficultyValue: row.difficulty_value,
    tags: row.tags ?? [],
    conceptTag: conceptTagFromTags(row.tags ?? []),
    verificationStatus: row.verification_status,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    authorId: row.author_id,
    status: row.status,
    locale: row.locale,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface LoadedQuestions {
  questions: Question[];
  topicTitles: Record<string, string>;
  /** True when these are the unverified in-memory demo questions. */
  isSample: boolean;
}

/** An honest empty result for a CONFIGURED environment when the verified bank is empty or
 *  errors — NEVER the demo bank, which must never reach a paying user as if it were real
 *  content. The caller renders a "being prepared / try again" state for an empty set. */
function emptyResult(): LoadedQuestions {
  return { questions: [], topicTitles: {}, isSample: false };
}

/**
 * Load verified, published questions for a course. In a CONFIGURED (prod) environment an
 * empty or failed bank returns an EMPTY result (callers render an honest empty state); the
 * demo sample set is reserved strictly for an unconfigured/dev environment.
 *
 * `scope.topicIds` (optional, additive — existing call sites are unchanged) narrows the
 * fetch to those objectives at the DB instead of hauling the whole course bank and
 * filtering in JS. A caller that already knows its topic scope (a paper-scoped exam,
 * a unit-scoped drill) should pass it. An EMPTY topicIds array means "no scope"
 * (identical to omitting it), so an unresolved scope can never blank the bank.
 */
export async function loadQuestions(
  courseId?: string,
  scope?: { topicIds?: readonly string[] },
): Promise<LoadedQuestions> {
  if (!isSupabaseConfigured) {
    return sampleResult();
  }

  try {
    // Founder-preview (ALLOW_DRAFT_CONTENT) reads via the service role so draft
    // content the questions RLS hides is served; prod uses the RLS-enforced anon
    // client (verified + course-access only).
    const supabase = contentClient();
    const gate = servableQuestionFilter(resolveContentGate());
    const topicIds = scope?.topicIds && scope.topicIds.length > 0 ? [...new Set(scope.topicIds)] : null;
    // PAGINATE: PostgREST caps a single select at ~1000 rows, but a course can have
    // ~1,700+ questions. Without this, ~750 questions (and every objective whose
    // questions sit past row 1000) silently vanish and the per-objective filter falls
    // back to the demo set — i.e. "the question set never changes per objective".
    const PAGE = 1000;
    const rows: QuestionRow[] = [];
    for (let from = 0; ; from += PAGE) {
      let query = supabase
        .from('questions')
        .select(QUESTION_ROW_COLUMNS)
        .in('verification_status', gate.verificationStatuses)
        .in('status', gate.statuses)
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (courseId) query = query.eq('course_id', courseId);
      if (topicIds) query = query.in('topic_id', topicIds);
      const { data, error } = await query;
      if (error) {
        if (rows.length > 0) break; // partial page already loaded — serve what we have
        return emptyResult();
      }
      if (!data || data.length === 0) break;
      rows.push(...(data as unknown as QuestionRow[]));
      if (data.length < PAGE) break;
    }
    if (rows.length === 0) return emptyResult();

    const questions = rows.map(mapQuestionRow);
    const topicTitles = await loadTopicTitles(
      supabase,
      questions.map((q) => q.topicId),
    );
    return { questions, topicTitles, isSample: false };
  } catch {
    return emptyResult();
  }
}

/**
 * Load the servable questions for a SPECIFIC set of ids (content-gated). Used by
 * the SRS review queue and the grade routes to resolve exactly the ids in play —
 * reliably, regardless of the global bank's default row cap (which an
 * `in('id', ...)` lookup sidesteps). Large id sets are fetched in bounded
 * batches. Returns only the ids that are actually servable; all-or-nothing on a
 * read failure ([] — same as the prior single-query semantics).
 */
export async function loadQuestionsByIds(ids: string[]): Promise<Question[]> {
  if (!isSupabaseConfigured || ids.length === 0) return [];
  try {
    const supabase = contentClient();
    const gate = servableQuestionFilter(resolveContentGate());
    const batches = await Promise.all(
      chunkIds(ids).map(async (batch) => {
        const { data, error } = await supabase
          .from('questions')
          .select(QUESTION_ROW_COLUMNS)
          .in('id', batch)
          .in('verification_status', gate.verificationStatuses)
          .in('status', gate.statuses);
        if (error || !data) throw new Error('questions by-id batch failed');
        return data as unknown as QuestionRow[];
      }),
    );
    return batches.flat().map(mapQuestionRow);
  } catch {
    return [];
  }
}

/**
 * Which of these question ids are currently SERVABLE (content-gated)? An
 * id-only projection for callers that need a count/set — the dashboard's due-
 * review tally previously pulled the FULL rows (stem, options, explanation …)
 * just to count them. Returns an empty set when unconfigured or on a failure
 * (same degraded shape the full-row load produced).
 */
export async function filterServableQuestionIds(ids: string[]): Promise<Set<string>> {
  if (!isSupabaseConfigured || ids.length === 0) return new Set();
  try {
    const supabase = contentClient();
    const gate = servableQuestionFilter(resolveContentGate());
    const batches = await Promise.all(
      chunkIds(ids).map(async (batch) => {
        const { data, error } = await supabase
          .from('questions')
          .select('id')
          .in('id', batch)
          .in('verification_status', gate.verificationStatuses)
          .in('status', gate.statuses);
        if (error || !data) throw new Error('question id batch failed');
        return data as { id: string }[];
      }),
    );
    return new Set(batches.flat().map((r) => r.id));
  } catch {
    return new Set();
  }
}

/**
 * The trusted grading set for a SUBMITTED batch of question ids — exactly those
 * rows, never a whole course bank (this is the grade routes' hot path; grading
 * used to re-fetch the entire bank per submission). Content-gated like every
 * serving read, so a retired/draft id simply doesn't resolve — identical to how
 * it dropped out of the old bank-intersection filter. The demo sample set is
 * served only when Supabase is unconfigured (dev walkthrough), mirroring
 * loadQuestions.
 */
export async function loadQuestionsForGrading(ids: string[]): Promise<LoadedQuestions> {
  if (!isSupabaseConfigured) {
    const wanted = new Set(ids);
    return {
      questions: SAMPLE_QUESTIONS.filter((q) => wanted.has(q.id)),
      topicTitles: SAMPLE_TOPIC_TITLES,
      isSample: true,
    };
  }
  const questions = await loadQuestionsByIds(ids);
  if (questions.length === 0) return emptyResult();
  const topicTitles = await loadTopicTitlesByIds(questions.map((q) => q.topicId));
  return { questions, topicTitles, isSample: false };
}

/** Topic titles for a set of topic ids (content-gated). */
export async function loadTopicTitlesByIds(ids: string[]): Promise<Record<string, string>> {
  if (!isSupabaseConfigured || ids.length === 0) return {};
  try {
    const supabase = contentClient();
    const { data, error } = await supabase
      .from('topics')
      .select('id, title')
      .in('id', Array.from(new Set(ids)));
    if (error || !data) return {};
    const map: Record<string, string> = {};
    for (const t of data as { id: string; title: string }[]) map[t.id] = t.title;
    return map;
  } catch {
    return {};
  }
}

async function loadTopicTitles(
  supabase: ReturnType<typeof createClient>,
  topicIds: string[],
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(topicIds));
  if (unique.length === 0) return {};
  // Titles only — the old `select('*')` hauled every topic column (description
  // etc.) to read two fields.
  const { data, error } = await supabase.from('topics').select('id, title').in('id', unique);
  if (error || !data) return {};
  const map: Record<string, string> = {};
  for (const t of data as { id: string; title: string }[]) map[t.id] = t.title;
  return map;
}

function sampleResult(): LoadedQuestions {
  return {
    questions: SAMPLE_QUESTIONS,
    topicTitles: SAMPLE_TOPIC_TITLES,
    isSample: true,
  };
}
