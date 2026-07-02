import type { Metadata } from 'next';
import Link from 'next/link';
import { Library } from 'lucide-react';
import { Container, SectionHeading, Card, Badge, Stat, Button } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { PulseCta } from '@/components/marketing/pulse-cta';
import { CONTENT_FACTS, PRICES_CAD, PRICE_KEYS, SITE, formatCount } from '@/contracts';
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

  return (
    <Container as="div" className="pb-16 pt-10 md:pt-14">
      <Reveal standalone variant="engrave">
        <SectionHeading
          eyebrow="Catalog"
          title="Power engineering, class by class"
          sub="4th and 3rd class now, with 2nd and 1st in production. Each course maps the real SOPEEC syllabus tree with exam weightings."
          as="h1"
        />
      </Reveal>

      {/* Real, verified counts (#25) — sourced from CONTENT_FACTS, never hardcoded. */}
      <Reveal standalone variant="plate">
        <div className="mx-auto mt-8 grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat value={formatCount(CONTENT_FACTS.lessonCount)} label="Guided lessons" align="center" />
          <Stat
            value={formatCount(CONTENT_FACTS.questionCount)}
            label="Questions, audited"
            align="center"
          />
          <Stat
            value="Audited"
            label="Answer keys — corrections logged"
            tone="success"
            align="center"
          />
          <Stat
            value={`${CONTENT_FACTS.examSimQuestions}-Q`}
            label="Exam simulator"
            align="center"
          />
        </div>
      </Reveal>

      <div className="mt-12">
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
                7 cards on 20% of the ~3,500px GROUP being visible — on a phone
                that's ~2 screens of blank catalog, and on short viewports the
                threshold could never fire at all. Each card now reveals itself. */}
            <div role="list" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course, courseIndex) => (
                <Reveal standalone variant="plate" key={course.id} role="listitem" className="h-full">
                  <Card padding="lg" className="flex h-full flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="live" mono>
                        {classLevelShort(course.classLevel)}
                      </Badge>
                      <span className="font-mono text-xs text-text-muted">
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
                    {/* Sales copy, not a spec sheet: each bullet is a concrete, true
                        outcome ('remembers every mistake' = the persisted learner
                        model; 'open-code-book' = real differentiator) and the
                        guarantee sits on the card with the price. */}
                    <ul className="flex flex-col gap-1.5 pt-1 text-body-sm text-text-secondary">
                      <li>
                        Every SOPEEC objective taught, drilled, and tracked — nothing on the
                        syllabus goes uncovered
                      </li>
                      <li>
                        The full audited question bank + the {CONTENT_FACTS.examSimQuestions}
                        -question open-code-book simulator at real exam weightings
                      </li>
                      <li>The Chief remembers every mistake you make and teaches to it</li>
                      <li>
                        One payment, yours until you pass — a failed exam reopens your access free
                      </li>
                    </ul>
                    <div className="mt-auto flex flex-col gap-3 pt-3">
                      <div className="flex items-center justify-between gap-3">
                        {/* Show the real per-paper price so the two flagship, paying
                            courses never look like they're hiding their cost next to
                            the Practice-only card's visible $149/mo. */}
                        {paperPassPrice(course.classLevel) != null && (
                          <Stat
                            label="Per paper — one-time"
                            value={`$${paperPassPrice(course.classLevel)}`}
                          />
                        )}
                        {/* Hide until real hours exist — a '—' where a number should
                            be reads as broken on a page asking for $399. */}
                        {(course.estStudyHours ?? 0) > 0 && (
                          <Stat
                            label="Typical study time"
                            value={studyHoursLabel(course.estStudyHours)}
                          />
                        )}
                      </div>
                      {/* Cadence law: one pulse per viewport — only the flagship
                          first card pulses; the rest render still. */}
                      <PulseCta
                        href="/onboarding"
                        label="Start free"
                        srLabel={`Start the ${course.title} free`}
                        pulse={courseIndex === 0}
                      />
                    </div>
                  </Card>
                </Reveal>
              ))}

              {/* 2nd + 1st class — in production. Mid-grid, not last: the ladder
                  continues between the live classes and the alternate way in, and
                  the fit page never ends on absence (peak-end). */}
              {(['2nd', '1st'] as const).map((cl) => (
                <Reveal standalone variant="plate" key={cl} role="listitem" className="h-full">
                  <Card variant="dashed" padding="lg" className="flex h-full flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="neutral" mono>
                        {cl}
                      </Badge>
                      <span className="font-mono text-xs text-text-muted">{cl} Class</span>
                    </div>
                    <h2 className="font-serif text-card-h3 font-semibold text-text-secondary">
                      {cl} Class
                    </h2>
                    <p className="text-body text-text-secondary">
                      In production now — the full syllabus tree, adaptive lessons, and the timed
                      simulator, built to the same bar as the classes above.
                    </p>
                    <div className="mt-auto pt-3">
                      <Badge tone="amber">Coming soon</Badge>
                    </div>
                  </Card>
                </Reveal>
              ))}

              {/* Practice-only subscription — a real way into the catalog; the
                  grid closes on a purchasable product. */}
              <Reveal standalone variant="plate" role="listitem" className="h-full">
                <Card padding="lg" className="flex h-full flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="neutral" mono>
                      PRACTICE
                    </Badge>
                    <span className="font-mono text-xs text-text-muted">Subscription</span>
                  </div>
                  <h2 className="font-serif text-card-h3 font-semibold text-text">Practice-only</h2>
                  <p className="text-body text-text-secondary">
                    Already have your materials? Drill the full audited bank for the paper you are
                    writing, plus the timed simulator — billed monthly,{' '}
                    {`$${PRICES_CAD.PRACTICE_PAPER_SWITCH} to switch papers.`}
                  </p>
                  <ul className="flex flex-col gap-1.5 pt-1 text-body-sm text-text-secondary">
                    <li>
                      {formatCount(CONTENT_FACTS.questionCount)} questions, every answer key audited
                    </li>
                    <li>
                      Unlimited practice + the {CONTENT_FACTS.examSimQuestions}-question simulator
                    </li>
                    <li>Elaborated feedback on every wrong answer</li>
                  </ul>
                  <div className="mt-auto flex flex-col gap-3 pt-3">
                    <Stat label="Monthly" value={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`} />
                    <PulseCta
                      href="/subscribe"
                      label="Start now"
                      srLabel="Start the Practice-only plan"
                      pulse={false}
                    />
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
      </div>
      {/* The not-affiliated disclosure already appears in the global Footer that
          renders immediately after this page — showing it again here (with no
          CTA of its own nearby) just repeated the identical sentence back to
          back with no added compliance value. */}
    </Container>
  );
}
