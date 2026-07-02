import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SectionHeading, Button } from '@/components/ui';
import type { ExamConfig } from '@/contracts';
import { PASS_MARK, SERVE_LIMITS } from '@/contracts';
import { toPublicQuestions } from '@/modules/practice';
import { assembleBoundedExam } from '@/modules/practice/sampling';
import { loadQuestions } from '@/modules/practice/data/questions';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass, listPapersForCourse, listTopicsForCourse } from '@/modules/catalog';
import { ExamRunner } from './exam-runner';
import { ExamResumeRow } from './exam-resume-row';
import { loadAnyAccess } from '@/modules/payments/access';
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
      <div className="flex flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Exam Simulator"
          title={profile?.targetClass ? `${profile.targetClass} Class — coming soon` : 'Choose your class first'}
          sub={
            profile?.targetClass
              ? "We're preparing the verified content for your class — the exam simulator opens for it shortly."
              : 'Set your target class in onboarding, then your exam simulator is scoped to it.'
          }
        />
        <div>
          {profile?.targetClass ? (
            <Button asChild variant="ghost">
              <Link href="/learn">Back to your path</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/onboarding">Set your class</Link>
            </Button>
          )}
        </div>
      </div>
    );
  }
  // PAPER SELECTION (founder: "where do I select the paper in exam sim?") — the
  // real sitting is per-paper, so a multi-paper class must choose before the
  // clock starts. ?paper=<id> scopes the exam; ?paper=all is the whole-class mix.
  const papers = await listPapersForCourse(course.id);
  const paperParam = typeof searchParams?.paper === 'string' ? searchParams.paper : null;
  const selectedPaper = papers.find((p) => p.id === paperParam) ?? null;
  const wholeClass = paperParam === 'all' || papers.length <= 1;

  if (papers.length > 1 && !selectedPaper && !wholeClass) {
    return (
      <div className="flex flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Exam Simulator"
          title="Which paper are you sitting?"
          sub="The real exam is one paper at a time — pick yours and the simulator assembles it at the real weightings. Or rehearse the whole class mixed."
        />
        {/* Live-attempt notice — an in-progress snapshot would be silently
            discarded by starting a different paper; surface it first. */}
        <ExamResumeRow papers={papers.map((p) => ({ id: p.id, code: p.code }))} />
        <div className="flex max-w-xl flex-col gap-3">
          {papers.map((p) => (
            <Button key={p.id} asChild variant="ghost" className="justify-start">
              <Link href={`/exam?paper=${encodeURIComponent(p.id)}`}>
                <span className="font-mono font-bold">{p.code}</span>
                <span className="ml-2 truncate">{p.title}</span>
              </Link>
            </Button>
          ))}
          <Button asChild variant="ghost" className="justify-start">
            <Link href="/exam?paper=all">
              <span className="font-mono font-bold">MIX</span>
              <span className="ml-2">Whole class, every paper mixed</span>
            </Link>
          </Button>
        </div>
      </div>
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
      <div className="flex flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Exam Simulator"
          title="Your exam bank is being prepared"
          sub="The verified question bank for your class is not available right now. This is usually brief — please check back shortly."
        />
        <div>
          <Button asChild variant="ghost">
            <Link href="/learn">Back to your path</Link>
          </Button>
        </div>
      </div>
    );
  }
  // Assemble a bounded, topic-balanced exam (SOPEEC ~100) instead of shipping the
  // whole bank to the client — keeps the simulator realistic AND non-scrapable.
  const examCount = Math.min(questions.length, SERVE_LIMITS.EXAM_DEFAULT);
  const examQuestions = assembleBoundedExam(questions, examCount);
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
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Exam Simulator"
        title={selectedPaper ? `Timed exam — Paper ${selectedPaper.code}` : 'Timed exam'}
        sub="Real format, live countdown, jump between questions freely. No feedback until you submit — then a full pass/fail, per-objective breakdown, and answer review."
      />
      {papers.length > 1 && (
        <p className="-mt-4">
          <Link
            href="/exam"
            className="inline-flex min-h-[44px] items-center font-mono text-label text-accent underline-offset-4 hover:underline"
          >
            ← {selectedPaper ? `Switch paper (${selectedPaper.code})` : 'Choose a single paper instead'}
          </Link>
        </p>
      )}
      <ExamRunner
        questions={publicQuestions}
        config={config}
        examAttemptId={examAttemptId}
        topicTitles={topicTitles}
        isSample={isSample}
      />
    </div>
  );
}
