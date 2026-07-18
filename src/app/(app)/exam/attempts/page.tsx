import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isFullSitting, isQualifyingSitting } from '@/modules/learning/exam-verdict';
import { RecentSittings, type SittingSummary } from '../recent-sittings';

export const metadata: Metadata = {
  title: 'Past Sittings',
  description: 'Every graded exam sitting on record, each with its permanent replay.',
};

// Per-user, RLS-scoped — never prerender.
export const dynamic = 'force-dynamic';

/**
 * The full sitting ledger. /exam shows the last six; every replay page lives at
 * /exam/attempts/[id] — so the bare /exam/attempts URL people will predictably
 * try must list the record, not 404 (live report: the branded 404 dead-ended
 * the natural "see all my sittings" guess).
 */
export default async function ExamAttemptsIndexPage() {
  if (!isSupabaseConfigured) redirect('/exam');
  const user = await getCachedUser();
  if (!user) redirect('/exam');

  const supabase = createClient();
  const [{ data: attemptRows }, { data: paperRows }] = await Promise.all([
    supabase
      .from('exam_attempts')
      .select('id, paper_id, score, passed, total_questions, duration_seconds, submitted_at')
      .eq('user_id', user.id)
      .eq('status', 'submitted')
      .order('submitted_at', { ascending: false })
      .limit(100),
    supabase.from('papers').select('id, code'),
  ]);
  const paperCodeById = new Map((paperRows ?? []).map((p) => [p.id as string, p.code as string]));

  const sittings: SittingSummary[] = ((attemptRows ?? []) as {
    id: string;
    paper_id: string | null;
    score: number | null;
    passed: boolean | null;
    total_questions: number | null;
    duration_seconds: number | null;
    submitted_at: string | null;
  }[])
    .filter((r) => r.submitted_at !== null && typeof r.score === 'number')
    .filter((r) =>
      // Full sittings only — chapter checks are reviewed from /learn and would
      // drown the mock ledger this page exists to show.
      isFullSitting({
        paperId: r.paper_id,
        totalQuestions: r.total_questions,
        durationSeconds: r.duration_seconds,
        score: r.score,
      }),
    )
    .map((r) => ({
      id: r.id,
      submittedAtIso: r.submitted_at as string,
      paperCode: r.paper_id ? (paperCodeById.get(r.paper_id) ?? null) : null,
      scorePct: Math.round((r.score as number) * 100),
      passed: r.passed ?? false,
      qualifying: isQualifyingSitting({
        paperId: r.paper_id,
        totalQuestions: r.total_questions,
        durationSeconds: r.duration_seconds,
        score: r.score,
      }),
    }));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-h2 font-semibold text-text">Past sittings</h1>
        <p className="text-body text-text-secondary">
          Every graded full sitting on record — open one for its verdict and answer review.
        </p>
      </div>
      {sittings.length > 0 ? (
        <RecentSittings sittings={sittings} />
      ) : (
        <p className="text-body text-text-secondary">
          No graded sittings yet. Your first timed exam lands here the moment you submit it.
        </p>
      )}
      <div>
        <Link href="/exam" className="text-body font-medium text-accent hover:underline">
          ← Back to the exam hall
        </Link>
      </div>
    </div>
  );
}
