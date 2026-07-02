import type { Metadata } from 'next';
import Link from 'next/link';
import { SectionHeading, Callout, Button } from '@/components/ui';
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
import { loadAnyAccess, loadLessonAccess } from '@/modules/payments/access';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = {
  title: 'Adaptive Practice',
  description:
    'Endless, difficulty-adaptive practice with instant explanations — kept in your zone of proximal development.',
};

export const dynamic = 'force-dynamic';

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
      <div className="flex flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Practice"
          title={profile?.targetClass ? `${profile.targetClass} Class — coming soon` : 'Choose your class first'}
          sub={
            profile?.targetClass
              ? "We're preparing the verified practice bank for your class — it opens shortly."
              : 'Set your target class in onboarding to start adaptive practice scoped to it.'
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

  // Honest empty state — the verified bank for this class is empty or briefly unavailable.
  // NEVER fall through to demo content for a paying learner.
  if (questions.length === 0) {
    return (
      <div className="flex flex-col gap-8">
        <SectionHeading
          as="h1"
          eyebrow="Practice"
          title="Your question bank is being prepared"
          sub="The verified practice bank for your class is not available right now. This is usually brief — please check back shortly."
        />
        <div>
          <Button asChild variant="ghost">
            <Link href="/learn">Back to your path</Link>
          </Button>
        </div>
      </div>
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

  // Picker options = the units that actually have servable questions, derived
  // from the loaded pool (never offers a dead-end unit), each labeled with its
  // "Paper · PanGlobal section" group so bare objective titles aren't ambiguous
  // across the class (founder). Grouped-syllabus order, then title.
  const objectiveGroups = await loadObjectiveOptions(course.id);
  const groupById = new Map(objectiveGroups.map((o) => [o.id, o.group]));
  const topicOptions: TopicOption[] = Array.from(new Set(questions.map((q) => q.topicId)))
    .map((id) => ({
      id,
      title: topicTitles[id] ?? 'Untitled objective',
      group: groupById.get(id),
    }))
    .sort((a, b) =>
      (a.group ?? '') === (b.group ?? '')
        ? a.title.localeCompare(b.title)
        : (a.group ?? '').localeCompare(b.group ?? ''),
    );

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
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Practice"
        title={topicName ? `Practice: ${topicName}` : 'Adaptive practice'}
        sub="Each question is matched to your current mastery. Answer, see the rationale, and watch the gauge climb."
      />
      {requestedButEmpty && (
        <Callout tone="neutral">
          No questions are available for that objective yet — showing all objectives instead.
        </Callout>
      )}
      <TopicPicker topics={topicOptions} activeTopicId={activeTopicId} />
      <PracticeRunner
        // Re-mount when the drilled objective changes so the runner re-initializes its
        // question from the NEW scoped pool (its `current` is a useState initializer that
        // otherwise only runs on first mount — the cause of "the question never changes").
        key={activeTopicId ?? 'all'}
        questions={toPublicQuestions(pool)}
        topicTitles={topicTitles}
        isSample={isSample}
        initialMastery={initialMastery}
        initialMasteryByTopic={initialMasteryByTopic}
        canAskChief={canUseTutor}
      />
      {/* Standing honest line per spec 7.5.2 */}
      <Callout tone="neutral">
        Practice shows you where you stand. When a topic needs teaching, that&apos;s the Paper Pass.
      </Callout>
    </div>
  );
}
