import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Eyebrow, ProgressBar, Stat } from '@/components/ui';
// Button, Card, Eyebrow kept for the readiness stats + exam room sections below
import { getLearningOverview } from '@/modules/learning/data';
import { getProfile } from '@/modules/auth';
import { ReadinessRing } from '@/components/learning/readiness-ring';
import { CourseMap } from '@/modules/learning/components/course-map';
import { SessionPlanCard } from '@/components/learning/SessionPlanCard';
import { ReturnGreeting } from '@/components/dashboard/ReturnGreeting';
import { FirstLoginPage } from './first-login-page';
import { computeStreak } from '@/modules/dashboard/streak';
import { mapStudyDay } from '@/modules/dashboard/mappers';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Class home' };
export const dynamic = 'force-dynamic';

/**
 * Class Home — the daily command center AND the first-login achievability moment.
 *
 * First-login (firstLessonBegun=false): the three-zone achievability layout
 * (COMPLETE_EXPERIENCE_SPEC Part 1) — make the credential feel finite, the
 * baseline feel like a starting line, and the single next action unmissable.
 *
 * Returning learner: the Continue card + CourseMap.
 */
export default async function LearnPage({
  searchParams,
}: {
  searchParams?: { checkout?: string };
}) {
  const [overview, profile, streak] = await Promise.all([
    getLearningOverview(),
    getProfile(),
    getCurrentStreak(),
  ]);
  const { path, readiness, today, week, course, gateIncludesDraft } = overview;

  // Stripe Checkout success returns HERE (the first-lesson moment), not to
  // account settings — a buyer's next screen must be the thing they bought.
  const checkoutConfirmed = searchParams?.checkout === 'success';

  if (!course) {
    return (
      <section className="pb-16 pt-4">
        <Card padding="lg" className="flex flex-col items-start gap-3">
          <Eyebrow>Your class</Eyebrow>
          <h1 className="font-serif text-h3 font-semibold text-text">Choose your class to begin</h1>
          <p className="text-body text-text-secondary">
            Your path appears once you&apos;ve selected a target class in onboarding.
          </p>
          <Button asChild className="min-h-[44px]">
            <Link href="/onboarding/class">Choose your class</Link>
          </Button>
        </Card>
      </section>
    );
  }

  // Derive counts for the finite-credential line.
  const objectiveCount = path.totalObjectives;
  const unitCount = path.sections.length;

  // The first lesson or next resume pointer — drives the "Start here" card.
  const firstObjective = path.resume;
  const resumeSectionTitle = firstObjective
    ? (path.sections.find((s) =>
        s.objectives.some((o) => o.objectiveId === firstObjective.objectiveId),
      )?.title ?? null)
    : null;

  // The first-login CTA MUST route to the LESSON, not path.resume.href: for a
  // strong diagnostic the resume href is /practice, where FirstBeginMoment never
  // mounts, so first_lesson_begun never flips and the learner is stuck on the
  // first-login screen forever. The lesson route mounts FirstBeginMoment (the only
  // caller of markFirstLessonBegun) and matches the "Begin your first lesson" label.
  const firstLessonHref = firstObjective ? `/learn/${firstObjective.objectiveId}` : null;

  const firstName = profile?.firstName ?? null;
  const isFirstLogin = profile?.firstLessonBegun === false;
  // When a single paper is focused, label the (paper-scoped) path with the paper, not the
  // whole class — otherwise the readiness/objective counts read as if they were class-wide.
  const classLabel = overview.focusedPaperCode ? `${course.title} · ${overview.focusedPaperCode}` : course.title;
  const summitLabel = `${classLabel} — Exam-Ready`;

  // Payment acknowledgment — shown on BOTH render paths (a fresh buyer is
  // usually still in the first-login state). One calm confirmation, then the
  // room itself is the receipt: everything below is what they just bought.
  const checkoutBanner = checkoutConfirmed ? (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border border-success-border bg-success-soft px-4 py-3"
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-success-text">
        Payment confirmed
      </span>
      <span className="text-body text-text">
        Your access is active — this is your classroom, and your first session is ready below.
      </span>
    </div>
  ) : null;

  // --- FIRST-LOGIN ACHIEVABILITY MOMENT ---
  if (isFirstLogin) {
    return (
      <>
        {checkoutBanner}
        <FirstLoginPage
        firstName={firstName}
        classLabel={classLabel}
        summitLabel={summitLabel}
        readinessScore={readiness.score}
        readinessReady={readiness.ready}
        objectiveCount={objectiveCount}
        unitCount={unitCount}
        firstObjectiveTitle={firstObjective?.title ?? null}
        firstObjectiveHref={firstLessonHref}
        chapterTitle={resumeSectionTitle}
        estMinutes={today.estMinutes > 0 ? today.estMinutes : 8}
        sections={path.sections}
        solidCount={path.solidObjectives}
        gateIncludesDraft={gateIncludesDraft}
      />
      </>
    );
  }

  // --- RETURNING LEARNER ---
  return (
    <section className="pb-16 pt-4">
      <div className="flex flex-col gap-6">
        {checkoutBanner}
        {/* Return greeting — warm, acknowledges away duration (Part 4.3). Full width. */}
        {profile?.lastSeenAt !== undefined && (
          <ReturnGreeting
            lastSeenAt={profile?.lastSeenAt ?? null}
            firstName={profile?.firstName ?? null}
          />
        )}

        {gateIncludesDraft && (
          <Badge tone="amber">Founder preview — serving draft content (not yet verified)</Badge>
        )}

        {/* Two-column on desktop. NOT sticky (founder): "Your class" and "Today's
            session" scroll together as one page — the old sticky rail made the
            columns move independently. Single stacked column on mobile. */}
        {/* Mobile ordering (sweep #10): today's plan leads (thumb-zone next-best
            action), identity + readiness second, and the course map — thousands
            of pixels of CLIMB trail — LAST, so readiness is never buried under
            it. Desktop uses explicit grid placement: identity left (spans both
            rows), plan row 1 right, map row 2 right. */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-8">
          {/* IDENTITY + READINESS — scrolls with the page. */}
          <div className="order-2 lg:col-start-1 lg:row-start-1 lg:row-span-2">
            <div className="flex flex-col gap-5">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Eyebrow>Your class</Eyebrow>
                <h1 className="font-serif text-display-2 font-semibold text-text">{classLabel}</h1>
                {streak >= 2 && (
                  <span className="mt-0.5 inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-label font-medium text-accent">
                    🔥 {streak}-day streak
                  </span>
                )}
              </div>

              <div className="flex justify-center lg:justify-start">
                <ReadinessRing score={readiness.score} ready={readiness.ready} size={200} />
              </div>

              {/* Readiness stats */}
              <Card padding="lg" className="flex flex-col gap-4">
                <div className="flex flex-col gap-3">
                  <Eyebrow>Readiness</Eyebrow>
                  <div className="flex flex-wrap gap-4">
                    <Stat value={`${readiness.score}%`} label="Readiness" />
                    <Stat
                      value={`${readiness.solidObjectives}/${readiness.totalObjectives}`}
                      label="Objectives solid"
                    />
                    {/* Hidden until they've passed at least one timed mock — no "0/10". */}
                    {readiness.qualifyingMocks > 0 && (
                      <Stat
                        value={`${readiness.qualifyingMocks}/${readiness.requiredMocks}`}
                        label="Timed mocks ≥70%"
                        tone="live"
                      />
                    )}
                  </div>
                </div>
                <p className="text-body text-text-secondary">{readiness.message}</p>

                {/* Per-unit progress (founder: papers → PanGlobal units, each with a
                    bar that FILLS as the unit is worked — not a bunch of words).
                    Unit name and its readout sit IN LINE with the completion bar.
                    Fill = average mastery across the unit's objectives, so every
                    practice session visibly moves it. */}
                {path.sections.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    {(() => {
                      const byPaper = new Map<string, typeof path.sections>();
                      for (const s of path.sections) {
                        const key = s.paperCode ?? '';
                        const list = byPaper.get(key) ?? [];
                        list.push(s);
                        byPaper.set(key, list);
                      }
                      return Array.from(byPaper).map(([paperCode, sections]) => (
                        <div key={paperCode || 'class'} className="flex flex-col gap-1.5">
                          {paperCode && (
                            <p className="pt-1 font-mono text-micro uppercase tracking-label text-text-muted">
                              Paper {paperCode}
                            </p>
                          )}
                          {sections.map((s) => {
                            const objs = s.objectives;
                            const avg =
                              objs.length > 0
                                ? Math.round(
                                    objs.reduce((sum, o) => sum + o.mastery, 0) / objs.length,
                                  )
                                : 0;
                            return (
                              <div key={s.sectionId} className="flex items-center gap-2.5">
                                <span
                                  className="min-w-0 flex-1 truncate text-[13px] text-text-secondary"
                                  title={s.title}
                                >
                                  {s.title}
                                </span>
                                <span className="w-24 shrink-0">
                                  <ProgressBar value={avg} label={`${s.title} progress`} />
                                </span>
                                <span className="w-10 shrink-0 text-right font-mono text-[12px] tabular-nums text-text-muted">
                                  {avg}%
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ));
                    })()}
                  </div>
                )}
                <Link
                  href="/learn/certificate"
                  className={
                    readiness.ready
                      ? 'mt-1 inline-block rounded-lg bg-accent px-4 py-2 text-center text-body font-medium text-white'
                      : 'inline-flex min-h-[44px] items-center text-label text-accent underline-offset-2 hover:underline'
                  }
                >
                  {readiness.ready
                    ? '🎓 Exam-ready — get your certificate'
                    : 'Your path to the certificate →'}
                </Link>
              </Card>
            </div>
          </div>

          {/* TODAY'S PLAN + EXAM ROOM — first on mobile (primary action). */}
          <div className="order-1 flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-1">
            {/* TODAY — Adaptive session plan card (spec Part 6.5) */}
            <SessionPlanCard plan={today} weekMessage={week.message} />

            {/* Exam room */}
            <Card padding="lg" className="flex flex-col gap-3">
              <Eyebrow>Exam room</Eyebrow>
              <p className="text-body text-text-secondary">
                Rehearse under the clock.{' '}
                <strong className="font-semibold text-text">Timed mock papers</strong> are what move
                your readiness gate above — pass them at 70%+ under the clock. The full simulation is a whole-class
                dress rehearsal for confidence (it doesn&apos;t count toward the gate). Chapter exams
                open from the map as you clear sections.
              </p>
              <div className="flex flex-wrap gap-3">
                {/* Mock exams is the readiness-driving action → primary. */}
                <Button asChild className="min-h-[44px]">
                  <Link href="/learn/mock">Mock exams</Link>
                </Button>
                <Button asChild variant="ghost" className="min-h-[44px]">
                  <Link href="/exam">Full exam simulation</Link>
                </Button>
              </div>
            </Card>
          </div>

          {/* COURSE MAP — its own block so mobile can push it below readiness. */}
          {path.sections.length > 0 && (
            <div className="order-3 flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-start-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-h3 font-semibold text-text">
                  Your path to {classLabel}
                </h2>
                <span className="font-mono text-micro uppercase tracking-wide text-text-muted">
                  {path.solidObjectives} / {path.totalObjectives} solid
                </span>
              </div>
              <CourseMap sections={path.sections} summitLabel={summitLabel} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** This learner's current consecutive-day study streak (0 when none / signed-out). */
async function getCurrentStreak(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  try {
    const user = await getCachedUser();
    if (!user) return 0;
    const supabase = createClient();
    const { data } = await supabase
      .from('study_days')
      .select('*')
      .eq('user_id', user.id)
      .order('day', { ascending: false })
      .limit(90);
    const days = (data ?? []).map(mapStudyDay);
    const today = new Date().toISOString().slice(0, 10);
    return computeStreak(days, today).current;
  } catch {
    return 0;
  }
}
