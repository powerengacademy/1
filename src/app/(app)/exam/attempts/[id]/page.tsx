import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { loadQuestionsForGrading } from '@/modules/practice/data/questions';
import { listPapersForCourse } from '@/modules/catalog';
import { MOCK_PASS_THRESHOLD } from '@/modules/learning';
import { rebuildExamReplay } from '@/modules/learning/exam-replay';
import { isTimedSitting, sittingKindOf } from '@/modules/learning/exam-verdict';
import { ExamResults } from '../../exam-runner';

export const metadata: Metadata = {
  title: 'Exam Sitting',
  description: 'The permanent record of a graded exam sitting: verdict, per-objective breakdown, and full answer review.',
};

// Per-user, RLS-scoped — never prerender.
export const dynamic = 'force-dynamic';

type ExamAttemptRow = Database['public']['Tables']['exam_attempts']['Row'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The PERMANENT replay of a graded sitting (audit: the verdict + answer review
 * lived only in client state — one refresh from loss, while exam_attempts had
 * persisted everything). Loads the learner's own attempt row (RLS `exam_attempts_owner`
 * + an explicit user_id filter), joins the stored answers against the trusted
 * bank, and renders through the SAME <ExamResults> the live runner uses.
 * Serves every sitting kind from the one table: per-paper mocks, whole-class
 * sims, and chapter checks.
 */
export default async function ExamAttemptPage({ params }: { params: { id: string } }) {
  // An unconfigured env has no persisted attempts; a malformed id can't be one.
  if (!isSupabaseConfigured || !UUID_RE.test(params.id)) notFound();
  const user = await getCachedUser();
  if (!user) notFound(); // not yours (not even signed in) — same 404 as not-found

  const supabase = createClient();
  const { data } = await supabase
    .from('exam_attempts')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', user.id) // belt-and-braces on top of RLS
    .eq('status', 'submitted')
    .maybeSingle();
  const row = data as ExamAttemptRow | null;
  if (!row) notFound();

  // Join the stored answers against the trusted bank (server-side; the sitting
  // is graded, so serving the key + explanations here mirrors post-submit).
  // Fetch only the attempt's own questions — never the whole course bank.
  const storedIds = Array.isArray(row.answers)
    ? Array.from(
        new Set(
          (row.answers as Array<{ questionId?: unknown }>).flatMap((a) =>
            typeof a?.questionId === 'string' ? [a.questionId] : []
          )
        )
      )
    : [];
  const { questions: bank, topicTitles } = await loadQuestionsForGrading(storedIds);
  const replay = rebuildExamReplay(
    {
      id: row.id,
      totalQuestions: row.total_questions,
      correctCount: row.correct_count,
      score: row.score,
      passMark: row.pass_mark,
      passed: row.passed,
      durationSeconds: row.duration_seconds,
      answers: row.answers,
      breakdown: row.breakdown,
    },
    bank,
  );

  const sittingKind = sittingKindOf({
    paperId: row.paper_id,
    totalQuestions: row.total_questions,
    durationSeconds: row.duration_seconds,
    score: row.score,
  });

  // Paper label + this sitting's qualifying ordinal ("mock k of N"): count the
  // qualifying sittings on the same paper submitted BEFORE this one.
  let paperCode: string | null = null;
  let qualifyingBefore: number | null = null;
  if (row.paper_id !== null) {
    const papers = await listPapersForCourse(row.course_id);
    paperCode = papers.find((p) => p.id === row.paper_id)?.code ?? null;
    if (isTimedSitting(rowLike(row)) && row.submitted_at !== null) {
      const { count, error } = await supabase
        .from('exam_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('paper_id', row.paper_id)
        .eq('status', 'submitted')
        .gte('score', MOCK_PASS_THRESHOLD)
        .gt('duration_seconds', 0)
        .lt('submitted_at', row.submitted_at);
      // Unknown on error → the verdict falls back to k-free copy, never a wrong k.
      qualifyingBefore = error ? null : (count ?? null);
    }
  }

  const sittingDate = row.submitted_at
    ? new Date(row.submitted_at).toLocaleDateString('en-CA', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Chrome recedes (same register as /exam): a mono eyebrow line + one way back. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          {sittingKind === 'chapter' ? 'Chapter exam sitting' : 'Exam sitting'}
          {paperCode ? ` — Paper ${paperCode}` : ''}
        </h1>
        <Link
          href="/exam"
          className="inline-flex min-h-[44px] items-center font-mono text-label text-accent underline-offset-4 hover:underline"
        >
          ← Back to the simulator
        </Link>
      </div>
      <ExamResults
        result={replay.result}
        questions={replay.questions}
        answers={replay.answers}
        answerKey={replay.answerKey}
        explanations={replay.explanations}
        topicTitles={topicTitles}
        examAttemptId={row.id}
        sittingKind={sittingKind}
        qualifyingBefore={qualifyingBefore}
        sittingLabel={sittingDate ? `Past sitting · ${sittingDate}` : 'Past sitting'}
        unresolvedCount={replay.unresolvedCount}
      />
    </div>
  );
}

/** Narrow an exam_attempts row to the classifier shape. */
function rowLike(row: ExamAttemptRow) {
  return {
    paperId: row.paper_id,
    totalQuestions: row.total_questions,
    durationSeconds: row.duration_seconds,
    score: row.score,
  };
}
