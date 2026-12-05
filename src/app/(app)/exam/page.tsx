import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button, GaugeDial } from '@/components/ui';
import type { ExamConfig } from '@/contracts';
import { PASS_MARK, SERVE_LIMITS } from '@/contracts';
import { toPublicQuestions } from '@/modules/practice';
import { assembleBoundedExam } from '@/modules/practice/sampling';
import { loadLearnerExposure } from '@/modules/practice/data/exposure';
import { mockPriority } from '@/modules/practice/exposure';
import { loadQuestions } from '@/modules/practice/data/questions';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass, listPapersForCourse, listTopicsForCourse } from '@/modules/catalog';
import { Lock } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { MOCK_PASS_THRESHOLD, REQUIRED_MOCKS } from '@/modules/learning';
import { isFullSitting, isQualifyingSitting } from '@/modules/learning/exam-verdict';
import { ExamRunner } from './exam-runner';
import { ExamResumeRow } from './exam-resume-row';
import { RecentSittings, type SittingSummary } from './recent-sittings';
import { loadAnyAccess, loadCoveredPaperIds } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = {
  title: 'Exam Simulator',
  description:
    'Timed, real-format exam simulation with a question navigator, 65% SOPEEC pass mark, and full answer review after submit.',
};

// Per-user, auth-gated, and uses a fresh attempt id — never statically prerender.
export const dynamic = 'force-dynamic';

const SAMPLE_COURSE_ID = '00000000-0000-4000-8000-0000000000c0';
const SECONDS_PER_QUESTION = 90;

/** Designed zero-state for the simulator (Direction A) — see practice/page.tsx. */
function ChamberNotice({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  sub: string;
  action: ReactNode;
}) {
  return (
    <section className="grid items-center gap-8 rounded-2xl bg-iron p-6 text-on-iron shadow-lg md:p-8 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          {eyebrow}
        </p>
        <h1 className="mt-4 max-w-[24ch] font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[32px] [text-wrap:balance]">
          {title}
        </h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">{sub}</p>
        <div className="mt-6">{action}</div>
      </div>
      <div aria-hidden="true" className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 shadow-lg">
        <GaugeDial value={0} size={140} />
        <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
          First reading pending
        </p>
      </div>
    </section>
  );
}

/**
 * Timed exam simulator (CLAUDE.md §5.5). Server component loads the trusted bank,
 * STRIPS answers to PublicQuestion before sending to the client (no feedback
 * until submit), and configures the timed run. Grading happens server-side via
 * /api/practice/exam/grade.
 */
export default async function ExamPage({
  searchParams,
}: {
  searchParams?: { paper?: string };
}) {
  if (!(await loadAnyAccess())) {
    return (
      <UpgradeWall
        feature="The timed exam simulator"
        reason="Full timed, real-format exam simulations are part of a paid plan. The free plan includes your first lesson — unlock a plan for the simulator, practice, review, and your instructor."
      />
    );
  }
  const profile = await getProfile();
  const course = profile?.targetClass ? await getPublishedCourseByClass(profile.targetClass) : null;
  // Fail closed: a learner whose class has no published course (e.g. 2nd/1st/5th at a
  // 4th+3rd launch) must NOT get an exam assembled from OTHER classes. loadQuestions with
  // no courseId returns the global cross-class bank, so guard here.
  if (!course) {
    return (
      <ChamberNotice
        eyebrow="Exam simulator"
        title={
          profile?.targetClass ? `${profile.targetClass} Class — coming soon` : 'Choose your class first'
        }
        sub={
          profile?.targetClass
            ? "We're preparing the verified content for your class — the exam simulator opens for it shortly."
            : 'Set your target class in onboarding, then your exam simulator is scoped to it.'
        }
        action={
          profile?.targetClass ? (
            <Button asChild size="lg">
              <Link href="/learn">Back to your path</Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href="/onboarding">Set your class</Link>
            </Button>
          )
        }
      />
    );
  }
  // PAPER SELECTION (founder: "where do I select the paper in exam sim?") — the
  // real sitting is per-paper, so a multi-paper class must choose before the
  // clock starts. ?paper=<id> scopes the exam; ?paper=all is the whole-class mix.
  const papers = await listPapersForCourse(course.id);
  const paperParam = typeof searchParams?.paper === 'string' ? searchParams.paper : null;
  const selectedPaper = papers.find((p) => p.id === paperParam) ?? null;
  // FOCUSED-PAPER GATING (founder): a Paper Pass covers ONE paper — other
  // papers are visible but locked, and the whole-class mix needs class-wide
  // access (it would otherwise leak every other paper's questions).
  const covered = await loadCoveredPaperIds(course.id, papers.map((p) => p.id));
  const ownsPaper = (id: string) => covered === 'all' || covered.has(id);
  const ownsWholeClass = covered === 'all';
  const wholeClass = (paperParam === 'all' || papers.length <= 1) && ownsWholeClass;

  // A deep link to a paper the plan doesn't cover walls honestly — never runs.
  if (selectedPaper && !ownsPaper(selectedPaper.id)) {
    return (
      <UpgradeWall
        feature={`Paper ${selectedPaper.code} exam simulation`}
        reason="Your pass covers a different paper. Add this paper to sit its timed exam — your progress on your current paper is untouched."
      />
    );
  }

  // PAST SITTINGS (audit: the graded review was one refresh from loss) — every
  // submitted attempt has a permanent replay at /exam/attempts/[id]; surface the
  // recent full sittings here, plus this paper's banked qualifying-mock count for
  // the briefing/verdict. All best-effort: a failed read never blocks the exam.
  let recentSittings: SittingSummary[] = [];
  let qualifyingBefore: number | null = null;
  if (isSupabaseConfigured) {
    try {
      const user = await getCachedUser();
      if (user) {
        const supabase = createClient();
        const paperCodeById = new Map(papers.map((p) => [p.id, p.code]));
        const { data: attemptRows } = await supabase
          .from('exam_attempts')
          .select('id, paper_id, score, passed, total_questions, duration_seconds, submitted_at')
          .eq('user_id', user.id)
          .eq('course_id', course.id)
          .eq('status', 'submitted')
          .order('submitted_at', { ascending: false })
          .limit(12);
        recentSittings = ((attemptRows ?? []) as {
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
            // Full sittings only — the short chapter checks live on /learn.
            isFullSitting({
              paperId: r.paper_id,
              totalQuestions: r.total_questions,
              durationSeconds: r.duration_seconds,
              score: r.score,
            }),
          )
          .slice(0, 6)
          .map((r) => ({
            id: r.id,
            submittedAtIso: r.submitted_at as string,
            paperCode: r.paper_id ? (paperCodeById.get(r.paper_id) ?? null) : null,
            scorePct: Math.round((r.score as number) * 100),
            qualifying: isQualifyingSitting({
              paperId: r.paper_id,
              totalQuestions: r.total_questions,
              durationSeconds: r.duration_seconds,
              score: r.score,
            }),
            passed: r.passed === true,
          }));
        if (selectedPaper) {
          const { count, error } = await supabase
            .from('exam_attempts')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .eq('paper_id', selectedPaper.id)
            .eq('status', 'submitted')
            .gte('score', MOCK_PASS_THRESHOLD)
            .gt('duration_seconds', 0);
          // Unknown on error → the verdict uses k-free copy, never a wrong k.
          qualifyingBefore = error ? null : (count ?? null);
        }
      }
    } catch {
      // History is a bonus surface — the simulator itself must always run.
    }
  }

  if ((papers.length > 1 && !selectedPaper && !wholeClass) || (paperParam === 'all' && !ownsWholeClass)) {
    // THE BRIEFING — a full-width cast-iron picker where the paper choice IS
    // the action (Hick: no competing CTA on this screen); a live attempt is
    // the loudest object on it (Zeigarnik). Past sittings sit quietly below.
    return (
      <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
        <div className="p-6 md:p-8">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            Exam simulator — {profile?.targetClass} Class
          </p>
          <h1 className="mt-4 max-w-[22ch] font-serif text-[28px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]">
            Which paper are you <em className="not-italic text-accent-bright">sitting</em>?
          </h1>
          <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
            The real exam is one paper at a time — pick yours and the simulator assembles it at the
            real weightings. Clear {Math.round(MOCK_PASS_THRESHOLD * 100)}%+ under the clock to bank
            a qualifying mock — {REQUIRED_MOCKS} bank the exam-ready gate.
          </p>
          {/* Live-attempt notice — an in-progress snapshot would be silently
              discarded by starting a different paper; surface it first. */}
          <div className="mt-5">
            <ExamResumeRow papers={papers.map((p) => ({ id: p.id, code: p.code }))} />
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {papers.map((p) =>
              ownsPaper(p.id) ? (
                <Link
                  key={p.id}
                  href={`/exam?paper=${encodeURIComponent(p.id)}`}
                  className="group flex min-h-[76px] items-center justify-between gap-4 rounded-xl bg-surface-1 p-5 shadow-lg transition-transform duration-fast hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-xl font-bold tabular-nums text-text">{p.code}</span>
                    <span className="mt-0.5 truncate text-[14px] text-text-secondary">{p.title}</span>
                  </span>
                  <span aria-hidden="true" className="font-mono text-accent">
                    →
                  </span>
                </Link>
              ) : (
                // Not in the plan — visible, honest, one tap from unlocking.
                // Carry the paper they clicked: /upgrade prices + preselects IT.
                <Link
                  key={p.id}
                  href={`/upgrade?paper=${p.code}`}
                  aria-label={`Paper ${p.code} — not in your plan; unlock it`}
                  className="flex min-h-[76px] items-center justify-between gap-4 rounded-xl border border-on-iron/15 bg-on-iron/5 p-5 transition-colors hover:bg-on-iron/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-xl font-bold tabular-nums text-on-iron-muted">
                      {p.code}
                    </span>
                    <span className="mt-0.5 truncate text-[14px] text-on-iron-muted">{p.title}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
                    <Lock size={13} aria-hidden="true" /> Unlock
                  </span>
                </Link>
              ),
            )}
          </div>
          {ownsWholeClass && (
            <Link
              href="/exam?paper=all"
              className="mt-4 flex min-h-[56px] items-center gap-3 rounded-xl border border-on-iron/15 bg-on-iron/5 px-5 text-on-iron transition-colors hover:bg-on-iron/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
            >
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-on-iron-muted">
                MIX
              </span>
              <span className="text-[14px] text-on-iron">Whole class, every paper mixed</span>
            </Link>
          )}
        </div>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-12 bg-accent-bright" />
        </div>
      </section>
      <RecentSittings sittings={recentSittings} />
      </div>
    );
  }

  // Fail closed: past the picker with neither class-wide access nor a covered
  // selected paper (e.g. entitlements for a different course), never assemble
  // from the full bank.
  if (!wholeClass && !selectedPaper) {
    return (
      <UpgradeWall
        feature="The timed exam simulator"
        reason="Your plan doesn't cover this class's papers yet. Unlock a paper to sit its timed exam."
      />
    );
  }

  const { questions: allQuestions, topicTitles, isSample } = await loadQuestions(course.id);

  // Scope the pool to the selected paper via the syllabus (objective → parent
  // section → paper). Falls back to the full pool if the mapping is empty.
  let questions = allQuestions;
  if (selectedPaper) {
    const topics = await listTopicsForCourse(course.id);
    const sectionPaper = new Map(
      topics.filter((t) => t.parentTopicId === null).map((t) => [t.id, t.paperId]),
    );
    const paperTopicIds = new Set(
      topics
        .filter(
          (t) => t.parentTopicId !== null && sectionPaper.get(t.parentTopicId) === selectedPaper.id,
        )
        .map((t) => t.id),
    );
    const scoped = allQuestions.filter((q) => paperTopicIds.has(q.topicId));
    if (scoped.length > 0) questions = scoped;
  }

  // Honest empty state — never assemble a "demo exam" from unverified content for a payer.
  if (questions.length === 0) {
    return (
      <ChamberNotice
        eyebrow="Exam simulator"
        title="Your exam bank is being prepared"
        sub="The verified question bank for your class is not available right now. This is usually brief — please check back shortly."
        action={
          <Button asChild size="lg">
            <Link href="/learn">Back to your path</Link>
          </Button>
        }
      />
    );
  }
  // Assemble a bounded, topic-balanced exam (SOPEEC ~100) instead of shipping the
  // whole bank to the client — keeps the simulator realistic AND non-scrapable.
  const examCount = Math.min(questions.length, SERVE_LIMITS.EXAM_DEFAULT);
  // Cold Read: the learner's private mock reserve and never-seen questions first, then
  // ones never used in an earlier exam, so a retake is a new paper, not a memory test.
  const exposure = isSample ? null : await loadLearnerExposure();
  const nowMs = Date.now();
  const examQuestions = assembleBoundedExam(
    questions,
    examCount,
    exposure ? (q) => mockPriority(exposure.userId, q.id, exposure.map, nowMs) : undefined,
  );
  const publicQuestions = toPublicQuestions(examQuestions);

  const config: ExamConfig = {
    courseId: isSample
      ? SAMPLE_COURSE_ID
      : (course?.id ?? examQuestions[0]?.courseId ?? SAMPLE_COURSE_ID),
    paperId: selectedPaper?.id ?? null,
    questionCount: publicQuestions.length,
    durationSeconds: Math.max(60, publicQuestions.length * SECONDS_PER_QUESTION),
    passMark: PASS_MARK,
  };

  const examAttemptId = randomUUID();

  return (
    <div className="flex flex-col gap-5">
      {/* Chrome recedes while working: the page header collapses to a mono
          eyebrow line — the briefing/exam below IS the page. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          Exam simulator{selectedPaper ? ` — Paper ${selectedPaper.code}` : ''}
        </h1>
        {papers.length > 1 && (
          <Link
            href="/exam"
            className="inline-flex min-h-[44px] items-center font-mono text-label text-accent underline-offset-4 hover:underline"
          >
            ← {selectedPaper ? `Switch paper (${selectedPaper.code})` : 'Choose a single paper instead'}
          </Link>
        )}
      </div>
      <ExamRunner
        questions={publicQuestions}
        config={config}
        examAttemptId={examAttemptId}
        topicTitles={topicTitles}
        isSample={isSample}
        paperCode={selectedPaper?.code ?? null}
        qualifyingBefore={qualifyingBefore}
        recentSittings={<RecentSittings sittings={recentSittings} />}
      />
    </div>
  );
}
