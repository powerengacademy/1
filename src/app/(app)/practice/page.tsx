import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { SectionHeading, Callout, Button, GaugeDial } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass } from '@/modules/catalog';
import { SERVE_LIMITS } from '@/contracts';
import { loadQuestions } from '@/modules/practice/data/questions';
import { boundedPracticePool } from '@/modules/practice/sampling';
import { toPublicQuestions } from '@/modules/practice';
import { loadAverageMastery, loadMasteryByTopic } from '@/modules/practice/data/mastery';
import { loadObjectiveOptions } from '@/modules/catalog/objective-groups';
import { PracticeRunner } from './practice-runner';
import { TopicPicker, type TopicOption } from './topic-picker';
import { loadAnyAccess, loadCoveredPaperIds, loadLessonAccess } from '@/modules/payments/access';
import { listPapersForCourse } from '@/modules/catalog';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = {
  title: 'Adaptive Practice',
  description:
    'Endless, difficulty-adaptive practice with instant explanations — kept in your zone of proximal development.',
};

export const dynamic = 'force-dynamic';

/**
 * ChamberNotice — the designed zero-state for the work chambers (Direction A):
 * a cast-iron notice with ONE way forward and a ghost instrument, so an empty
 * branch never reads as a dead page. File-local on purpose (page identity).
 */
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
 * Adaptive practice (CLAUDE.md §5.4). Scoped to the learner's class, content-gated
 * (serves the real bank in founder-preview, verified-only in prod), and honors
 * ?topic=<objectiveId> so "drill this objective" links from the path/coach
 * actually target it. Falls back to the full pool when a topic has no servable
 * questions yet, so it never dead-ends.
 */
export default async function PracticePage({
  searchParams,
}: {
  searchParams?: { topic?: string; mode?: string };
}) {
  // Paywall (free = first lesson only). Gate BEFORE any loaders so a free account
  // never runs the heavy bank query — minimal compute for non-paying users.
  if (!(await loadAnyAccess())) {
    return (
      <UpgradeWall
        feature="Adaptive practice"
        reason="Unlimited adaptive practice is part of a paid plan. Unlock a plan to drill the full question bank in your zone of proximal development."
      />
    );
  }
  const profile = await getProfile();
  const course = profile?.targetClass ? await getPublishedCourseByClass(profile.targetClass) : null;
  // Fail closed: a class with no published course must not serve another class's bank
  // (loadQuestions with no courseId returns the global cross-class set).
  if (!course) {
    return (
      <ChamberNotice
        eyebrow="Practice chamber"
        title={
          profile?.targetClass ? `${profile.targetClass} Class — coming soon` : 'Choose your class first'
        }
        sub={
          profile?.targetClass
            ? "We're preparing the verified practice bank for your class — it opens shortly."
            : 'Set your target class in onboarding to start adaptive practice scoped to it.'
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
  const { questions: bankQuestions, topicTitles, isSample } = await loadQuestions(course.id);

  // FOCUSED-PAPER GATING (founder): a Paper Pass covers ONE paper — the
  // practice bank, the drill picker, and the adaptive pool are scoped to the
  // covered papers via the syllabus mapping. Skipped for the demo sample set
  // (unmapped by construction). objectiveGroups is loaded here since the
  // mapping doubles as the picker's group labels below.
  const objectiveGroups = await loadObjectiveOptions(course.id);
  let questions = bankQuestions;
  if (!isSample) {
    const papers = await listPapersForCourse(course.id);
    const covered = await loadCoveredPaperIds(course.id, papers.map((p) => p.id));
    if (covered !== 'all') {
      const coveredTopicIds = new Set(
        objectiveGroups.filter((o) => o.paperId && covered.has(o.paperId)).map((o) => o.id),
      );
      questions = bankQuestions.filter((q) => coveredTopicIds.has(q.topicId));
    }
  }

  // Honest empty state — the verified bank for this class is empty or briefly unavailable.
  // NEVER fall through to demo content for a paying learner.
  if (questions.length === 0) {
    return (
      <ChamberNotice
        eyebrow="Practice chamber"
        title="Your question bank is being prepared"
        sub="The verified practice bank for your class is not available right now. This is usually brief — please check back shortly."
        action={
          <Button asChild size="lg">
            <Link href="/learn">Back to your path</Link>
          </Button>
        }
      />
    );
  }

  const topic = typeof searchParams?.topic === 'string' ? searchParams.topic : undefined;
  const scoped = topic ? questions.filter((q) => q.topicId === topic) : questions;
  // Bound the pool the client receives so one page load can't dump the whole
  // bank (anti-scraping). The adaptive runner still picks within this set; a
  // reload re-samples for fresh questions.
  const pool = boundedPracticePool(scoped.length > 0 ? scoped : questions, SERVE_LIMITS.PRACTICE_POOL);
  // The active topic only "counts" when it actually scoped the pool; an unknown
  // ?topic silently falls back to the full pool, so don't claim it's active.
  const activeTopicId = topic && scoped.length > 0 ? topic : undefined;
  const topicName = activeTopicId ? topicTitles[activeTopicId] : undefined;
  // A requested ?topic with no servable questions silently falls back to all topics;
  // explain it instead of confusing a learner who clicked "drill this objective".
  const requestedButEmpty = Boolean(topic) && scoped.length === 0;

  // Picker options = the objectives that actually have servable questions,
  // each labeled with its "Paper · PanGlobal section" group so bare titles
  // aren't ambiguous across the class (founder). PRESERVE the loader's true
  // syllabus order (paper → unit → objective) — never re-sort alphabetically.
  const groupById = new Map(objectiveGroups.map((o) => [o.id, o.group]));
  const servable = new Set(questions.map((q) => q.topicId));
  const topicOptions: TopicOption[] = objectiveGroups
    .filter((o) => servable.has(o.id))
    .map((o) => ({ id: o.id, title: topicTitles[o.id] ?? o.title, group: o.group }));
  // Servable topics missing from the syllabus mapping still get offered (flat).
  for (const id of servable) {
    if (!topicOptions.some((t) => t.id === id)) {
      topicOptions.push({ id, title: topicTitles[id] ?? 'Untitled objective' });
    }
  }

  const [avgMastery, initialMasteryByTopic, tutorAccess] = await Promise.all([
    loadAverageMastery(),
    loadMasteryByTopic(),
    // The tutor needs lesson access (Paper/Class Pass) — a Practice subscriber lacks it, so
    // the "Ask the Chief" affordance is hidden for them rather than leading to a wall.
    loadLessonAccess(course.id, profile?.targetPaper ?? null),
  ]);
  const canUseTutor = tutorAccess.hasAccess;
  const initialMastery = avgMastery ?? undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* Chrome recedes: heading + picker share one row at 1440 (kills the
          stacked dead zone); the question below is the page's hero. The old
          sub sentence lives in the InstrumentPanel's contract line now. */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <SectionHeading
          as="h1"
          eyebrow="Practice chamber"
          title={topicName ? `Practice: ${topicName}` : 'Adaptive practice'}
        />
        <div className="w-full lg:w-auto">
          <TopicPicker topics={topicOptions} activeTopicId={activeTopicId} />
        </div>
      </div>
      {requestedButEmpty && (
        <Callout tone="neutral">
          No questions are available for that objective yet — showing all objectives instead.
        </Callout>
      )}
      <PracticeRunner
        // Re-mount when the drilled objective changes so the runner re-initializes its
        // question from the NEW scoped pool (its `current` is a useState initializer that
        // otherwise only runs on first mount — the cause of "the question never changes").
        key={activeTopicId ?? 'all'}
        questions={toPublicQuestions(pool)}
        topicTitles={topicTitles}
        topicGroups={Object.fromEntries(groupById)}
        isSample={isSample}
        initialMastery={initialMastery}
        initialMasteryByTopic={initialMasteryByTopic}
        canAskChief={canUseTutor}
      />
      {/* Standing honest line per spec 7.5.2 — a footline, not a boxed alert. */}
      <div className="border-t border-border pt-4">
        <p className="text-[13px] leading-relaxed text-text-muted">
          Practice shows you where you stand. When a topic needs teaching, that&apos;s the Paper
          Pass.
        </p>
      </div>
    </div>
  );
}
