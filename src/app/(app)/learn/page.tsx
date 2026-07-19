import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Eyebrow, ProgressBar, Stat } from '@/components/ui';
// Button, Card, Eyebrow kept for the readiness stats + exam room sections below
import { getLearningOverview } from '@/modules/learning/data';
import { getProfile } from '@/modules/auth';
import { ReadinessRing } from '@/components/learning/readiness-ring';
import { ReadinessTrajectory } from '@/modules/learning/components/readiness-trajectory';
import { CourseMap } from '@/modules/learning/components/course-map';
import { SessionPlanCard } from '@/components/learning/SessionPlanCard';
import { ReturnGreeting } from '@/components/dashboard/ReturnGreeting';
import { FirstLoginPage } from './first-login-page';
import { computeStreak } from '@/modules/dashboard/streak';
import { mapStudyDay } from '@/modules/dashboard/mappers';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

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
  const { path, readiness, today, quick, week, course, gateIncludesDraft } = overview;
  const { readinessSnapshots, todayDate, examDate } = overview;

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

  // The coach needs signal before it can plan honestly (founder): today's
  // session stays quiet until at least two objectives carry real readings —
  // before that, the one next action is simply the next lesson on the path.
  const touchedObjectives = path.sections.reduce(
    (n, s) => n + s.objectives.filter((o) => o.mastery > 0).length,
    0,
  );
  const planReady = touchedObjectives >= 2;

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
        aboveLineCount={readiness.totalObjectives - readiness.whatsLeft.length}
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

        {/* THE CLASS HOME BAND — a slim iron greeting that reads real state.
            NO action on it: the session card below owns the room's one CTA. */}
        <ClassHomeBand
          classLabel={classLabel}
          firstName={firstName}
          streak={streak}
          behind={today.behind}
          hasReviews={today.items.some((i) => i.type === 'review')}
          readinessScore={readiness.score}
          // "Objectives solid" comes from the PATH (raw-mastery band) so it always
          // matches the map's green checks on this same screen; readiness.score
          // legitimately keeps the review-decay penalty.
          solid={path.solidObjectives}
          total={path.totalObjectives}
          planMinutes={today.estMinutes}
        />

        {/* Two-column on desktop. NOT sticky (founder): "Your class" and "Today's
            session" scroll together as one page — the old sticky rail made the
            columns move independently. Single stacked column on mobile. */}
        {/* Mobile ordering (sweep #10): today's plan leads (thumb-zone next-best
            action), identity + readiness second, and the course map — thousands
            of pixels of CLIMB trail — LAST, so readiness is never buried under
            it. Desktop uses explicit grid placement: identity left (spans both
            rows), plan row 1 right, map row 2 right. */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-8">
          {/* READINESS — one docked instrument panel (identity lives in the band). */}
          <div className="order-2 lg:col-start-1 lg:row-start-1 lg:row-span-2">
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-1 p-6 shadow-lg">
              <Eyebrow>Readiness</Eyebrow>
              <div className="flex justify-center">
                <ReadinessRing
                  score={readiness.score}
                  ready={readiness.ready}
                  size={200}
                  // "Above the line" = objectives at/above the 65 pass line =
                  // total minus the remaining holes (whatsLeft). This is the
                  // honest goal-gradient count that moves every session.
                  aboveLine={readiness.totalObjectives - readiness.whatsLeft.length}
                  totalObjectives={readiness.totalObjectives}
                />
              </div>

              {/* Readiness trajectory — the climb over time (audit C2e). Draws
                  once a couple of daily snapshots exist; shows its own quiet
                  "charting after your first few sessions" line before that. */}
              <ReadinessTrajectory
                snapshots={readinessSnapshots}
                currentScore={readiness.score}
                examDate={examDate}
                today={todayDate}
              />

              <div className="flex flex-col gap-4 border-t border-border pt-4">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-4">
                    <Stat value={`${readiness.score}%`} label="Readiness" />
                    {/* Solid count from the PATH (raw band) — must agree with the
                        map beside it; the ring/score above keep decay. */}
                    <Stat
                      value={`${path.solidObjectives}/${path.totalObjectives}`}
                      label="Objectives solid"
                    />
                    {/* Hidden until they've passed at least one timed mock — no "0/10". */}
                    {readiness.qualifyingMocks > 0 && (
                      <Stat
                        value={`${readiness.qualifyingMocks}/${readiness.requiredMocks}`}
                        label="Timed mocks ≥85%"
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
              </div>
            </div>

            {/* EXAM ROOM — docked directly under the readiness instrument it
                feeds (founder): pass timed papers at 85%+ and the gate above
                moves. ONE room now — /exam owns paper choice, the mix, and the
                qualifying-mock credit. */}
            <Card padding="lg" className="mt-6 flex flex-col gap-3">
              <Eyebrow>SOPEEC Exam Simulator</Eyebrow>
              <p className="text-body text-text-secondary">
                Rehearse under the clock. Pick your paper and a passing sitting at{' '}
                <strong className="font-semibold text-text">85%+</strong> moves the readiness gate
                above; the whole-class mix is a dress rehearsal. Chapter exams open from the map as
                you clear sections.
              </p>
              {/* Ghost: ONE primary per screen — the session CTA owns the room.
                  Full width so it aligns with the card edges (founder 2.1). */}
              <Button asChild variant="ghost" fullWidth className="min-h-[44px]">
                <Link href="/exam">Go to Exam Simulator</Link>
              </Button>
            </Card>
          </div>

          {/* TODAY'S PLAN — first on mobile (primary action). */}
          <div className="order-1 flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-1">
            {/* TODAY — the adaptive session plan (spec Part 6.5). It waits for
                signal: until a couple of objectives carry real readings the
                coach has nothing honest to build from (founder directive). */}
            {planReady ? (
              <SessionPlanCard plan={today} quickPlan={quick} weekMessage={week.message} />
            ) : (
              <EarlyPathCard
                resumeTitle={path.resume?.title ?? null}
                resumeHref={path.resume ? `/learn/${path.resume.objectiveId}` : null}
              />
            )}
          </div>

          {/* COURSE MAP — its own block so mobile can push it below readiness. */}
          {path.sections.length > 0 && (
            <div
              id="course-map"
              className="order-3 flex min-w-0 scroll-mt-24 flex-col gap-3 lg:col-start-2 lg:row-start-2"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-h3 font-semibold text-text">
                  Your path to {classLabel}
                </h2>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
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
    const [{ data }, tz] = await Promise.all([
      supabase
        .from('study_days')
        .select('*')
        .eq('user_id', user.id)
        .order('day', { ascending: false })
        .limit(90),
      loadUserTimeZone(supabase, user.id),
    ]);
    const days = (data ?? []).map(mapStudyDay);
    // The learner's calendar day (stored timezone; UTC until synced) — matches
    // the day the write paths stamp, so the chain never breaks on UTC rollover.
    const today = todayInTimeZone(resolveUserTimeZone(tz));
    return computeStreak(days, today).current;
  } catch {
    return 0;
  }
}

/** Headline states for the class-home band — first match wins (all real data). */
function bandHeadline({
  firstName,
  streak,
  behind,
  hasReviews,
}: {
  firstName: string | null;
  streak: number;
  behind: boolean;
  hasReviews: boolean;
}): { lead: string; em: string; tail: string } {
  if (behind) return { lead: "Behind pace — today's plan is ", em: 'pure catch-up', tail: '.' };
  if (hasReviews)
    return {
      lead: firstName ? `${firstName}, your reviews are due — ` : 'Your reviews are due — ',
      em: 'the needle slips',
      tail: ' if you wait.',
    };
  if (streak >= 2) return { lead: `Day ${streak} on shift — `, em: 'keep the chain', tail: '.' };
  return { lead: 'Back at the bench — ', em: 'one session', tail: ' moves the dial.' };
}

/** Slim iron greeting band — reads real state, carries NO action (the session
 *  card below owns the room's one CTA). File-local (Direction A). */
function ClassHomeBand({
  classLabel,
  firstName,
  streak,
  behind,
  hasReviews,
  readinessScore,
  solid,
  total,
  planMinutes,
}: {
  classLabel: string;
  firstName: string | null;
  streak: number;
  behind: boolean;
  hasReviews: boolean;
  readinessScore: number;
  solid: number;
  total: number;
  planMinutes: number;
}) {
  const h = bandHeadline({ firstName, streak, behind, hasReviews });
  return (
    <section
      aria-labelledby="class-home-heading"
      className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
    >
      <div className="p-5 md:p-7">
        <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          Class home — {classLabel}
        </p>
        <h1
          id="class-home-heading"
          className="mt-3 max-w-[26ch] font-serif text-[26px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[30px] [text-wrap:balance]"
        >
          {h.lead}
          <em className="not-italic text-accent-bright">{h.em}</em>
          {h.tail}
        </h1>
      </div>
      <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
        <BandCell label="Streak">{streak > 0 ? `${streak} day${streak === 1 ? '' : 's'}` : '—'}</BandCell>
        <BandCell label="Objectives solid">{`${solid}/${total}`}</BandCell>
        <BandCell label="Readiness">{`${readinessScore} / 100`}</BandCell>
        <BandCell label="Today's plan">{`~${planMinutes} min`}</BandCell>
      </dl>
    </section>
  );
}

/** Pre-signal session card — the plan waits for readings; the next lesson is
 *  the one action until then. File-local (Direction A). */
function EarlyPathCard({
  resumeTitle,
  resumeHref,
}: {
  resumeTitle: string | null;
  resumeHref: string | null;
}) {
  return (
    <Card variant="feature" padding="lg" className="relative flex flex-col gap-3 overflow-hidden shadow-lg">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-accent-bright" />
      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-text-muted">
        Today&apos;s session
      </p>
      <h2 className="font-serif text-h3 font-semibold tracking-tight text-text">
        First readings before the plan.
      </h2>
      <p className="text-body text-text-secondary">
        Your adaptive plan builds itself from what your lessons show — finish your first couple and
        it starts coaching to your actual gaps.
      </p>
      {/* Objective titles run long — the CTA must never overflow the card at
          small widths (founder pixel report; audit 2026-07-17 "Continue:
          Define speed, velo…"). The label is ONE truncating line: the title
          ellipsizes via CSS inside a min-w-0 flex item (same pattern as the
          lesson done-card's Next button — never a JS character slice), while
          the arrow sits in its own shrink-0 item so truncation can never
          swallow it. Full title stays in the accessible name + hover title. */}
      <Button asChild size="lg" className="w-full max-w-full sm:w-auto">
        <Link href={resumeHref ?? '#course-map'} className="min-w-0 overflow-hidden">
          <span className="min-w-0 truncate" title={resumeTitle ?? undefined}>
            {resumeTitle ? `Continue: ${resumeTitle}` : 'Open your map'}
          </span>
          <span className="shrink-0" aria-hidden="true">
            →
          </span>
        </Link>
      </Button>
      <p className="font-mono text-xs leading-relaxed text-text-muted">
        Every lesson logs a reading — two readings set your first plan.
      </p>
    </Card>
  );
}

function BandCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
