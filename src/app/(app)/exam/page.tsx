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
import { getPublishedCourseByClass } from '@/modules/catalog';
import { ExamRunner } from './exam-runner';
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
export default async function ExamPage() {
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
  const { questions, topicTitles, isSample } = await loadQuestions(course.id);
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
    paperId: null,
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
        title="Timed exam"
        sub="Real format, live countdown, jump between questions freely. No feedback until you submit — then a full pass/fail, per-objective breakdown, and answer review."
      />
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
