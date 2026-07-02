import type { Metadata } from 'next';
import Link from 'next/link';
import { Library } from 'lucide-react';
import { Container, Card, Badge, Stat, Button } from '@/components/ui';
import { Reveal } from '@/components/marketing';
import { PulseCta } from '@/components/marketing/pulse-cta';
import { CONTENT_FACTS, PRICES_CAD, SITE, formatCount, type ClassLevel } from '@/contracts';
import {
  listPublishedCourses,
  classLevelLabel,
  classLevelShort,
  studyHoursLabel,
  catalogJsonLd,
} from '@/modules/catalog';
import { absoluteUrl } from '@/modules/marketing';
import { EmptyState } from '@/modules/catalog/components/empty-state';
import { paperPassPrice } from '@/modules/payments/pricing';

// Catalog reads request-bound, RLS-scoped Supabase data; render per request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Course catalog',
  description:
    "4th and 3rd class now, with 2nd and 1st in production — each with the real SOPEEC syllabus tree and exam weightings, taught with a master engineer's rigor.",
  alternates: { canonical: absoluteUrl('/courses') },
  openGraph: {
    title: `Course catalog · ${SITE.name}`,
    description:
      'SOPEEC power-engineering classes with the real syllabus tree and exam weightings.',
    url: absoluteUrl('/courses'),
    type: 'website',
  },
};

export default async function CoursesPage() {
  const courses = await listPublishedCourses();
  // Any unpublished class renders an honest coming-soon plate; a future
  // published course automatically evicts its plate.
  const comingSoon = (['2nd', '1st'] as const).filter(
    (cl) => !courses.some((c) => c.classLevel === cl),
  );

  return (
    <div className="contents">
      {/* THE CATALOG BAND — full-bleed iron; the ticket ladder opens in the
          hero's world. */}
      <section aria-labelledby="catalog-heading" className="bg-iron text-on-iron">
        <Container className="pb-0 pt-10 md:pt-14">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            Catalog
          </p>
          <div className="mt-6 grid items-start gap-8 pb-10 lg:grid-cols-[1fr_320px]">
            <div>
              {/* The full string stays intact in the accessible name (e2e pins
                  /power engineering, class by class/i). */}
              <h1
                id="catalog-heading"
                className="max-w-[22ch] font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] xl:text-[40px] [text-wrap:balance]"
              >
                Power engineering, <em className="not-italic text-accent-bright">class by class</em>
              </h1>
              <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
                4th and 3rd class now, with 2nd and 1st in production. Each course maps the real
                SOPEEC syllabus tree with exam weightings.
              </p>
            </div>
            {/* The steering wheel — one action on this screen. */}
            <div className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-5">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
                Next best action
              </h2>
              <Button asChild size="lg" fullWidth className="mt-3 focus-visible:ring-offset-iron">
                <Link href="/onboarding">Start free</Link>
              </Button>
              <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
                Your first full lesson and the placement diagnostic — see the standard for yourself.
              </p>
            </div>
          </div>
        </Container>
        {/* Real, verified counts — engraved, never floating cards. */}
        <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
          <CatalogStripCell label="Guided lessons">
            {formatCount(CONTENT_FACTS.lessonCount)}
          </CatalogStripCell>
          {/* Short labels — the long forms wrapped values onto stray lines at
              both breakpoints (audit finding); cell 3 carries the audit claim. */}
          <CatalogStripCell label="Questions">
            {formatCount(CONTENT_FACTS.questionCount)}
          </CatalogStripCell>
          <CatalogStripCell label="Answer keys">Audited</CatalogStripCell>
          <CatalogStripCell label="Exam simulator">
            {CONTENT_FACTS.examSimQuestions}-Q
          </CatalogStripCell>
        </dl>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
        </div>
      </section>

      <Container className="pb-16 pt-10 md:pt-12">
        {courses.length === 0 ? (
          <EmptyState
            icon={<Library size={32} aria-hidden="true" />}
            title="Catalog coming soon"
            message="We are building each SOPEEC class with its full syllabus tree and exam weightings. Check back shortly — the catalog goes live as content is verified."
          >
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button asChild>
                <Link href="/pricing">See plans &amp; pricing</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/onboarding">Start studying free</Link>
              </Button>
            </div>
          </EmptyState>
        ) : (
          <>
            {/* Per-card standalone reveals (sweep #11): one RevealGroup gated ALL
                cards on 20% of the whole grid being visible — each plate reveals
                itself instead. Order (conversion law): purchasable tickets, the
                rungs still being forged, then the alternate way in LAST — the
                page never ends on absence. */}
            <div role="list" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course, courseIndex) => (
                <Reveal standalone variant="plate" key={course.id} role="listitem" className="h-full">
                  <Card padding="lg" className="flex h-full flex-col gap-3">
                    {/* Certificate-plate header — engraved legend rule. */}
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <Badge tone="live" mono>
                        {classLevelShort(course.classLevel)}
                      </Badge>
                      <span className="font-mono text-xs uppercase tracking-[0.14em] text-text-muted">
                        {classLevelLabel(course.classLevel)}
                      </span>
                    </div>
                    <h2 className="font-serif text-card-h3 font-semibold text-text">
                      <Link
                        href={`/courses/${course.slug}`}
                        className="rounded transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {course.title}
                      </Link>
                    </h2>
                    {course.subtitle && (
                      <p className="text-body text-text-secondary">{course.subtitle}</p>
                    )}
                    {/* Outcome bullets with accent ticks; the guarantee moves
                        under the action as its printed contract. */}
                    <ul className="flex flex-col gap-1.5 pt-1 text-body-sm text-text-secondary">
                      <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                        Every SOPEEC objective taught, drilled, and tracked — nothing on the
                        syllabus goes uncovered
                      </li>
                      <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                        The full audited question bank + the {CONTENT_FACTS.examSimQuestions}
                        -question open-code-book simulator at real exam weightings
                      </li>
                      <li className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                        The Chief remembers every mistake you make and teaches to it
                      </li>
                    </ul>
                    <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
                      <div className="flex items-end justify-between gap-3">
                        {paperPassPrice(course.classLevel) != null && (
                          <Stat
                            label="Per paper — one-time"
                            value={`$${paperPassPrice(course.classLevel)}`}
                          />
                        )}
                        {(course.estStudyHours ?? 0) > 0 && (
                          <Stat
                            label="Typical study time"
                            value={studyHoursLabel(course.estStudyHours)}
                          />
                        )}
                      </div>
                      {/* Cadence law: one pulse per viewport — the flagship only. */}
                      <PulseCta
                        href="/onboarding"
                        label="Start free"
                        srLabel={`Start the ${course.title} free`}
                        pulse={courseIndex === 0}
                      />
                      <p className="font-mono text-[11px] leading-relaxed text-text-secondary">
                        One payment, yours until you pass — a failed exam reopens your access free
                      </p>
                    </div>
                  </Card>
                </Reveal>
              ))}

              {/* The rungs still being forged — honest open loops, no prices,
                  no dead CTAs. */}
              {comingSoon.map((cl) => (
                <Reveal standalone variant="plate" key={cl} role="listitem" className="h-full">
                  <ComingSoonPlate level={cl} />
                </Reveal>
              ))}

              {/* Practice-only — the alternate way in closes the grid; ghost so
                  the page keeps ONE heat action. It spans the leftover columns
                  when the last lg row is short (no dead hole; audit finding). */}
              <Reveal
                standalone
                variant="plate"
                role="listitem"
                className={
                  (courses.length + comingSoon.length + 1) % 3 === 2
                    ? 'h-full lg:col-span-2'
                    : (courses.length + comingSoon.length + 1) % 3 === 1
                      ? 'h-full lg:col-span-3'
                      : 'h-full'
                }
              >
                <Card padding="lg" className="flex h-full flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <Badge tone="neutral" mono>
                      PRACTICE
                    </Badge>
                    <span className="font-mono text-xs uppercase tracking-[0.14em] text-text-muted">
                      Subscription
                    </span>
                  </div>
                  <h2 className="font-serif text-card-h3 font-semibold text-text">Practice-only</h2>
                  <p className="text-body text-text-secondary">
                    Already have your materials? Drill the full audited bank for the paper you are
                    writing, plus the timed simulator.
                  </p>
                  <ul className="flex flex-col gap-1.5 pt-1 text-body-sm text-text-secondary">
                    <li className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                      {formatCount(CONTENT_FACTS.questionCount)} questions, every answer key audited
                    </li>
                    <li className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                      Unlimited practice + the {CONTENT_FACTS.examSimQuestions}-question simulator
                    </li>
                    <li className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-[3px] w-3.5 flex-none bg-accent" />
                      Elaborated feedback on every wrong answer
                    </li>
                  </ul>
                  <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
                    <Stat label="Monthly" value={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`} />
                    <PulseCta
                      href="/subscribe"
                      label="Start now"
                      srLabel="Start the Practice-only plan"
                      variant="ghost"
                      pulse={false}
                    />
                    <p className="font-mono text-[11px] leading-relaxed text-text-secondary">
                      Billed monthly · ${PRICES_CAD.PRACTICE_PAPER_SWITCH} to switch papers
                    </p>
                  </div>
                </Card>
              </Reveal>
            </div>

            {/* Closing band — the fit page never dead-ends after the grid. */}
            <Reveal standalone variant="plate" className="mt-12">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/onboarding">Start free</Link>
                </Button>
                <Button asChild size="lg" variant="ghost">
                  <Link href="/pricing">See plans &amp; pricing</Link>
                </Button>
              </div>
            </Reveal>
            <script
              type="application/ld+json"
              // eslint-disable-next-line react/no-danger -- static, server-generated JSON-LD
              dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogJsonLd(courses)) }}
            />
          </>
        )}
      </Container>
    </div>
  );
}

/** Engraved readout cell for the catalog band strip (ControlBand recipe). */
function CatalogStripCell({ label, children }: { label: string; children: React.ReactNode }) {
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

/** Honest coming-soon plate — an open loop pointing at a real future. */
function ComingSoonPlate({ level }: { level: ClassLevel }) {
  return (
    <Card variant="dashed" padding="lg" className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <Badge tone="neutral" mono>
          {level}
        </Badge>
        <span className="font-mono text-xs uppercase tracking-[0.14em] text-text-muted">
          {classLevelLabel(level)}
        </span>
      </div>
      <h2 className="font-serif text-card-h3 font-semibold text-text-secondary">
        {classLevelLabel(level)}
      </h2>
      <p className="text-body text-text-secondary">
        In production now — the full syllabus tree, adaptive lessons, and the timed simulator,
        built to the same bar as the classes above.
      </p>
      <div className="mt-auto pt-3">
        <Badge tone="amber">Coming soon</Badge>
      </div>
    </Card>
  );
}
