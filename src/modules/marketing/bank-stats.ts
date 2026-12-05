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

export interface BankStats {
  papers: PaperBankCount[];
  total: number;
  byClass: Partial<Record<ClassLevel, number>>;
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
    return { papers, total, byClass };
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
export const getBankStats = unstable_cache(readBankStats, ['marketing-bank-stats-v1'], {
  revalidate: BANK_STATS_REVALIDATE,
  tags: ['bank-stats'],
});
