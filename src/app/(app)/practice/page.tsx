import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { SectionHeading, Callout, Button, GaugeDial } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass } from '@/modules/catalog';
import { SERVE_LIMITS } from '@/contracts';
import { loadQuestions } from '@/modules/practice/data/questions';
import { boundedPracticePool } from '@/modules/practice/sampling';
import { loadLearnerExposure } from '@/modules/practice/data/exposure';
import { freshRemaining, freshnessTier, practiceCandidates } from '@/modules/practice/exposure';
import { toPublicQuestions } from '@/modules/practice';
import { loadAverageMastery, loadMasteryByTopic } from '@/modules/practice/data/mastery';
import { loadObjectiveOptions, loadUnitOptions } from '@/modules/catalog/objective-groups';
import { PracticeRunner } from './practice-runner';
import { composeBiasedPool, parseTopicsParam, resolveSessionConfig } from './session';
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
 * actually target it — plus ?topics=<id,id,id> (validated, capped) so the exam
 * verdict's "Drill my weakest from this sitting" can target several objectives
 * as one plan set. Falls back to the full pool when a scope has no servable
 * questions yet, so it never dead-ends.
 */
export default async function PracticePage({
  searchParams,
}: {
  searchParams?: {
    topic?: string;
    topics?: string;
    unit?: string;
    focus?: string;
    mode?: string;
    session?: string;
  };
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

  // THE DRILL PICKER lists PanGlobal UNITS grouped by paper (founder: "all it
  // needs is the paper and the unit") — ?unit=<sectionId> scopes the pool to
  // that unit's objectives. ?topic=<objectiveId> deep links (from the map /
  // coach "drill this") keep working underneath.
  const servable = new Set(questions.map((q) => q.topicId));
  const allUnits = isSample ? [] : await loadUnitOptions(course.id);
  const unitOptions = allUnits.filter((u) => u.topicIds.some((id) => servable.has(id)));

  const topic = typeof searchParams?.topic === 'string' ? searchParams.topic : undefined;
  const topicsParam = typeof searchParams?.topics === 'string' ? searchParams.topics : undefined;
  const unitParam = typeof searchParams?.unit === 'string' ? searchParams.unit : undefined;
  const focusWeak = searchParams?.focus === 'weak';
  const activeUnit = unitParam ? unitOptions.find((u) => u.id === unitParam) : undefined;
  const unitTopicIds = activeUnit ? new Set(activeUnit.topicIds) : null;

  const [avgMastery, initialMasteryByTopic, tutorAccess, exposure] = await Promise.all([
    loadAverageMastery(),
    loadMasteryByTopic(),
    // The tutor needs lesson access (Paper/Class Pass) — a Practice subscriber lacks it, so
    // the "Ask the Chief" affordance is hidden for them rather than leading to a wall.
    loadLessonAccess(course.id, profile?.targetPaper ?? null),
    // Cold Read: what this learner has already seen, across every session and surface.
    loadLearnerExposure(),
  ]);

  // THE WEAK-SPOT SET (?focus=weak — the coach's Start Drill): every servable
  // objective the learner has ATTEMPTED and not yet mastered, pooled together
  // so one session rotates across exactly where they've been struggling.
  const weakTopicIds = new Set(
    Object.entries(initialMasteryByTopic ?? {})
      .filter(([id, m]) => typeof m === 'number' && m > 0 && m < 65 && servable.has(id))
      .map(([id]) => id),
  );
  const weakActive = focusWeak && weakTopicIds.size > 0;

  // MULTI-TOPIC DRILL (?topics=a,b,c — the exam verdict's "Drill my weakest
  // from this sitting"): validated server-side against the servable objective
  // ids and capped at MAX_DRILL_TOPICS. The pool is the simple UNION of those
  // objectives' questions (proportional draw — the adaptive selector already
  // works the learner's level within it; weakest-first slot allocation over
  // thin ~8-question objectives would just force repeats). ?focus=weak and a
  // single ?topic outrank it.
  const drillTopicIds = !weakActive && !topic ? parseTopicsParam(topicsParam, servable) : [];
  const drillActive = drillTopicIds.length > 0;
  const drillTopicSet = new Set(drillTopicIds);

  const scoped = weakActive
    ? questions.filter((q) => weakTopicIds.has(q.topicId))
    : topic
      ? questions.filter((q) => q.topicId === topic)
      : drillActive
        ? questions.filter((q) => drillTopicSet.has(q.topicId))
        : unitTopicIds
          ? questions.filter((q) => unitTopicIds.has(q.topicId))
          : questions;
  // A scope only "counts" when it actually narrowed the pool; an unknown
  // ?topic/?topics/?unit silently falls back to the full pool, so don't claim it.
  const activeTopicId = !weakActive && topic && scoped.length > 0 ? topic : undefined;
  const activeUnitId =
    !weakActive && !topic && !drillActive && activeUnit && scoped.length > 0
      ? activeUnit.id
      : undefined;
  // COMPOSITION BIAS (path-aware coaching): an UNSCOPED visit serves ~70% from
  // objectives the learner has touched (weighted toward weak bands) and ~30%
  // everything else, so practice meets them where they've been instead of
  // spraying the whole syllabus. Scoped entries keep their scope exactly.
  // Either way the pool is bounded so one page load can't dump the whole bank
  // (anti-scraping); the adaptive runner still picks within this set and a
  // reload re-samples fresh questions.
  const unscoped = !weakActive && !activeTopicId && !drillActive && !activeUnitId;
  const basePool = scoped.length > 0 ? scoped : questions;
  // COLD READ (docs/ANTI_GAMING_DIRECTION.md): hold back this learner's mock reserve,
  // then keep the freshest tiers (never seen → faded → stale → recent) before the
  // usual composition bias picks the page's set. Memory spans sessions, so a reload
  // or a new day keeps serving questions they haven't seen until the bank runs dry.
  const nowMs = Date.now();
  const freshBase = practiceCandidates(basePool, {
    userId: exposure.userId,
    exposure: exposure.map,
    nowMs,
    need: SERVE_LIMITS.PRACTICE_POOL,
  });
  const pool = unscoped
    ? composeBiasedPool(freshBase, initialMasteryByTopic ?? {}, SERVE_LIMITS.PRACTICE_POOL)
    : boundedPracticePool(freshBase, SERVE_LIMITS.PRACTICE_POOL);
  const freshnessById = Object.fromEntries(
    pool.map((q) => [q.id, freshnessTier(exposure.map.get(q.id), nowMs)]),
  );
  const freshLeft = freshRemaining(
    basePool.map((q) => q.id),
    exposure.map,
  );
  // A per-visit key: options appear in a new order every time a question comes back,
  // yet SSR and hydration agree because the key is minted here and passed down.
  const serveKey = globalThis.crypto.randomUUID();
  const scopeName = weakActive
    ? 'your weak spots'
    : activeTopicId
      ? topicTitles[activeTopicId]
      : drillActive
        ? drillTopicIds.length === 1
          ? (topicTitles[drillTopicIds[0]!] ?? 'your weakest objective')
          : `your weakest ${drillTopicIds.length} objectives`
        : activeUnitId
          ? activeUnit?.title
          : undefined;
  // A requested scope with no servable questions silently falls back to everything;
  // explain it instead of confusing a learner who clicked "drill this".
  const requestedButEmpty =
    (Boolean(topic || unitParam) && scoped.length === 0) ||
    (focusWeak && !weakActive) ||
    (Boolean(topicsParam) && !weakActive && !topic && !drillActive && !activeUnitId);

  const groupById = new Map(objectiveGroups.map((o) => [o.id, o.group]));
  const unitPickerOptions: TopicOption[] = unitOptions.map((u) => ({
    id: u.id,
    title: u.title,
    group: u.group,
  }));
  const canUseTutor = tutorAccess.hasAccess;
  const initialMastery = avgMastery ?? undefined;

  // SESSION CONTAINER (loop-closure): a drill entry from the plan / coach /
  // dashboard / exam verdict ("?topic=…", "?topics=…" or "?focus=weak", when
  // the scope actually applied) runs as a bounded set with a completion screen,
  // so a plan "Drill" step can finish. "?session=N" sizes it explicitly; a
  // standalone visit stays endless with a set checkpoint every DEFAULT_SET_SIZE
  // questions.
  const session = resolveSessionConfig({
    sessionParam: typeof searchParams?.session === 'string' ? searchParams.session : undefined,
    scopedEntry: weakActive || Boolean(activeTopicId) || drillActive,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Chrome recedes: heading + picker share one row at 1440 (kills the
          stacked dead zone); the question below is the page's hero. The old
          sub sentence lives in the InstrumentPanel's contract line now. */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <SectionHeading
          as="h1"
          eyebrow="Practice chamber"
          title={scopeName ? `Practice: ${scopeName}` : 'Adaptive practice'}
        />
        <div className="w-full lg:w-auto">
          <TopicPicker topics={unitPickerOptions} activeTopicId={activeUnitId} />
        </div>
      </div>
      {requestedButEmpty && (
        <Callout tone="neutral">
          No questions are available there yet — showing your whole pool instead.
        </Callout>
      )}
      <PracticeRunner
        // Re-mount when the drill scope changes so the runner re-initializes its
        // question from the NEW scoped pool (its `current` is a useState initializer that
        // otherwise only runs on first mount — the cause of "the question never changes").
        key={
          weakActive
            ? 'weak'
            : (activeTopicId ??
              (drillActive ? `topics:${drillTopicIds.join('+')}` : undefined) ??
              activeUnitId ??
              'all')
        }
        questions={toPublicQuestions(pool)}
        topicTitles={topicTitles}
        topicGroups={Object.fromEntries(groupById)}
        isSample={isSample}
        initialMastery={initialMastery}
        initialMasteryByTopic={initialMasteryByTopic}
        canAskChief={canUseTutor}
        session={session}
        freshnessById={freshnessById}
        serveKey={serveKey}
        freshLeft={freshLeft}
      />
      {/* Standing honest line per spec 7.5.2 — a footline, not a boxed alert. */}
      <div className="border-t border-border pt-4">
        <p className="text-[13px] leading-relaxed text-text-muted">
          A right answer on a question you saw in the last month counts for less, so your
          readiness can&apos;t be memorized. When a topic needs teaching, not more questions,
          that&apos;s the Academy.
        </p>
      </div>
    </div>
  );
}
