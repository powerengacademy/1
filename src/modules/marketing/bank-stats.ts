import 'server-only';
import { unstable_cache } from 'next/cache';
import { PAPER_CODES, PAPER_META, type ClassLevel, type PaperCode } from '@/contracts';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';

/**
 * @module modules/marketing/bank-stats
 * LIVE question counts per SOPEEC paper for the marketing surfaces (BRAND_V3 §4:
 * "specificity over adjectives: live per-paper counts, never hardcoded").
 *
 * Counts only what a paying learner is actually served: status = published AND
 * verification_status = human_verified, attributed to a paper through its topic.
 * Uses the service role because anonymous RLS (correctly) hides the bank itself;
 * only aggregate COUNTS leave this function, never a row. Cached for an hour so
 * marketing pages stay static/ISR and never hit the database per request.
 */

export interface PaperBankCount {
  code: PaperCode;
  classLevel: ClassLevel;
  subject: string;
  questions: number;
}

export interface SampleSection {
  title: string;
  questions: number;
}

export interface BankStats {
  papers: PaperBankCount[];
  total: number;
  byClass: Partial<Record<ClassLevel, number>>;
  /** Smallest and largest single-paper bank: what ONE subscription actually covers. */
  perPaper: { min: number; max: number };
  /**
   * The real top-level sections of one paper with served counts, so the marketing
   * console preview shows the actual syllabus, not invented headings.
   */
  sample: { code: PaperCode; subject: string; total: number; sections: SampleSection[] } | null;
}

/** The paper the marketing preview shows (the beachhead first ticket). */
const SAMPLE_PAPER: PaperCode = '4A';

async function readSample(
  db: ReturnType<typeof createAdminClient>,
  paperId: string,
): Promise<SampleSection[]> {
  const { data: topics, error } = await db
    .from('topics')
    .select('id, parent_topic_id, title, sort_order')
    .eq('paper_id', paperId);
  if (error || !topics) return [];
  const rows = topics as { id: string; parent_topic_id: string | null; title: string; sort_order: number | null }[];
  const byId = new Map(rows.map((t) => [t.id, t]));
  const rootOf = (id: string): string => {
    let cur = byId.get(id);
    for (let i = 0; cur?.parent_topic_id && i < 8; i++) cur = byId.get(cur.parent_topic_id);
    return cur?.id ?? id;
  };
  const counts = new Map<string, number>();
  for (let from = 0; ; from += 1000) {
    const { data, error: qErr } = await db
      .from('questions')
      .select('topic_id, topics!inner(paper_id)')
      .eq('status', 'published')
      .eq('verification_status', 'human_verified')
      .eq('topics.paper_id', paperId)
      .range(from, from + 999);
    if (qErr || !data) break;
    for (const q of data as { topic_id: string }[]) {
      const r = rootOf(q.topic_id);
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    if (data.length < 1000) break;
  }
  return rows
    .filter((t) => !t.parent_topic_id && (counts.get(t.id) ?? 0) > 0)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((t) => ({ title: t.title, questions: counts.get(t.id) ?? 0 }));
}

/** How often the marketing counts refresh (seconds). Pages using them set the same revalidate. */
export const BANK_STATS_REVALIDATE = 3600;

async function readBankStats(): Promise<BankStats | null> {
  if (!isAdminConfigured()) return null;
  try {
    const db = createAdminClient();
    const { data: paperRows, error } = await db.from('papers').select('id, code');
    if (error || !paperRows) return null;

    const known = (paperRows as { id: string; code: string }[]).filter((p) =>
      (PAPER_CODES as readonly string[]).includes(p.code),
    );

    const counted = await Promise.all(
      known.map(async (p) => {
        const { count, error: countError } = await db
          .from('questions')
          .select('id, topics!inner(paper_id)', { count: 'exact', head: true })
          .eq('status', 'published')
          .eq('verification_status', 'human_verified')
          .eq('topics.paper_id', p.id);
        if (countError) throw countError;
        const code = p.code as PaperCode;
        return {
          code,
          classLevel: PAPER_META[code].classLevel,
          subject: PAPER_META[code].subject,
          questions: count ?? 0,
        } satisfies PaperBankCount;
      }),
    );

    // Canonical exam order (4A, 4B, 3A1 ...), never DB order.
    const papers = PAPER_CODES.map((code) => counted.find((c) => c.code === code)).filter(
      (p): p is PaperBankCount => Boolean(p && p.questions > 0),
    );
    if (papers.length === 0) return null;

    const byClass: Partial<Record<ClassLevel, number>> = {};
    for (const p of papers) byClass[p.classLevel] = (byClass[p.classLevel] ?? 0) + p.questions;
    const total = papers.reduce((sum, p) => sum + p.questions, 0);
    const sizes = papers.map((p) => p.questions);
    const samplePaper = papers.find((p) => p.code === SAMPLE_PAPER);
    const sampleRow = known.find((p) => p.code === SAMPLE_PAPER);
    const sections = samplePaper && sampleRow ? await readSample(db, sampleRow.id) : [];
    return {
      papers,
      total,
      byClass,
      perPaper: { min: Math.min(...sizes), max: Math.max(...sizes) },
      sample:
        samplePaper && sections.length > 0
          ? { code: samplePaper.code, subject: samplePaper.subject, total: samplePaper.questions, sections }
          : null,
    };
  } catch (err) {
    console.error('[marketing/bank-stats] could not read live counts', err);
    return null;
  }
}

/**
 * Live per-paper bank counts, cached. Returns null when the database is
 * unreachable or unconfigured; callers then omit the numbers rather than
 * inventing them.
 */
export const getBankStats = unstable_cache(readBankStats, ['marketing-bank-stats-v2'], {
  revalidate: BANK_STATS_REVALIDATE,
  tags: ['bank-stats'],
});
