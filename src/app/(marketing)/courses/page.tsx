import type { Metadata } from 'next';
import Link from 'next/link';
import { Library } from 'lucide-react';
import { Container, Card, Badge, Button, Nameplate } from '@/components/ui';
import { Reveal } from '@/components/marketing';
import { FreeCheckLink } from '@/components/marketing/cta';
import {
  CONTENT_FACTS,
  PAPERS_BY_CLASS,
  PAPER_META,
  PRICES_CAD,
  SITE,
  formatCount,
  type ClassLevel,
} from '@/contracts';
import {
  listPublishedCourses,
  classLevelLabel,
  classLevelShort,
  studyHoursLabel,
  catalogJsonLd,
} from '@/modules/catalog';
import { absoluteUrl } from '@/modules/marketing';
import { EmptyState } from '@/modules/catalog/components/empty-state';
import { classPassPrice, paperPassPrice, type ClassPassLevel } from '@/modules/payments/pricing';
import { getBankStats } from '@/modules/marketing/bank-stats';

// Catalog reads request-bound, RLS-scoped Supabase data; render per request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Course catalog',
  description: `Every 4th and 3rd class SOPEEC paper: a verified question bank at $${PRICES_CAD.PRACTICE_MONTHLY} a month per paper, timed mocks weighted like the real exam, and guided lessons if you need them.`,
  alternates: { canonical: absoluteUrl('/courses') },
  openGraph: {
    title: `Course catalog · ${SITE.name}`,
    description: 'Every 4th and 3rd class SOPEEC paper, with live question counts and prices.',
    url: absoluteUrl('/courses'),
    type: 'website',
  },
};

export default async function CoursesPage() {
  const [courses, stats] = await Promise.all([listPublishedCourses(), getBankStats()]);
  const countFor = (code: string) => stats?.papers.find((p) => p.code === code)?.questions ?? null;
  // Any unpublished class renders an honest coming-soon plate; a future
  // published course automatically evicts its plate.
  const comingSoon = (['2nd', '1st'] as const).filter(
    (cl) => !courses.some((c) => c.classLevel === cl),
  );

  return (
    <div className="contents">
      <section aria-labelledby="catalog-heading" className="bg-iron text-on-iron">
        <Container className="grid items-end gap-8 pb-10 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            {/* The full string stays intact in the accessible name (e2e pins
                /power engineering, class by class/i). */}
            <h1
              id="catalog-heading"
              className="max-w-[20ch] font-serif text-[36px] font-bold leading-[1.02] text-white sm:text-[48px]"
            >
              Power engineering, class by class
            </h1>
            <p className="mt-4 max-w-[56ch] text-[16px] leading-relaxed text-on-iron">
              Every paper of 4th and 3rd class, mapped to the SOPEEC syllabus and its weightings. Each
              paper has its own question bank at ${PRICES_CAD.PRACTICE_MONTHLY} a month, and guided lessons
              if questions aren&apos;t enough. 2nd and 1st class aren&apos;t ready yet.
            </p>
          </div>
          <FreeCheckLink onIron className="w-full sm:w-auto" />
        </Container>
        <dl className="grid grid-cols-2 border-t border-iron-700 bg-iron-800 lg:grid-cols-4">
          <CatalogStripCell label="Verified questions">
            {formatCount(stats?.total ?? CONTENT_FACTS.questionCount)}
          </CatalogStripCell>
          <CatalogStripCell label="Guided lessons">{formatCount(CONTENT_FACTS.lessonCount)}</CatalogStripCell>
          <CatalogStripCell label="Mock length">{CONTENT_FACTS.examSimQuestions} questions</CatalogStripCell>
          <CatalogStripCell label="Bank">${PRICES_CAD.PRACTICE_MONTHLY}/mo per paper</CatalogStripCell>
        </dl>
      </section>

      <Container className="pb-16 pt-10 md:pt-12">
        {courses.length === 0 ? (
          <EmptyState
            icon={<Library size={32} aria-hidden="true" />}
            title="Catalog coming soon"
            message="Each class goes live once its question bank is verified. Check back soon."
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
              {courses.map((course) => (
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
                    <ul className="flex flex-col divide-y divide-border border-y border-border" aria-label={`${course.title} papers`}>
                      {((PAPERS_BY_CLASS[course.classLevel] ?? []) as readonly (keyof typeof PAPER_META)[]).map((code) => {
                        const n = countFor(code);
                        return (
                          <li key={code} className="flex items-center gap-3 py-2.5">
                            <Nameplate size="sm">{code}</Nameplate>
                            <span className="flex-1 text-[14px] text-text-secondary">{PAPER_META[code].subject}</span>
                            {n !== null && (
                              <span className="font-mono text-[13px] tabular-nums text-text">
                                {formatCount(n)}
                                <span className="sr-only"> questions</span>
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-auto flex flex-col gap-3 pt-2">
                      <dl className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                        <div>
                          <dt className="text-[11px] uppercase tracking-[0.1em] text-text-muted">Question Bank</dt>
                          <dd className="text-[18px] font-semibold text-text">
                            ${PRICES_CAD.PRACTICE_MONTHLY}/mo <span className="text-[12px] font-normal text-text-muted">per paper</span>
                          </dd>
                        </div>
                        {paperPassPrice(course.classLevel) != null && (
                          <div>
                            <dt className="text-[11px] uppercase tracking-[0.1em] text-text-muted">Academy</dt>
                            <dd className="text-[18px] font-semibold text-text">
                              ${paperPassPrice(course.classLevel)}{' '}
                              <span className="text-[12px] font-normal text-text-muted">
                                per paper
                                {(['4th', '3rd'] as string[]).includes(course.classLevel)
                                  ? `, $${classPassPrice(course.classLevel as ClassPassLevel).toLocaleString('en-CA')} class`
                                  : ''}
                              </span>
                            </dd>
                          </div>
                        )}
                      </dl>
                      <Link
                        href={`/courses/${course.slug}`}
                        aria-label={`See the ${course.title} syllabus`}
                        className="inline-flex min-h-11 items-center text-[15px] font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                      >
                        See the syllabus
                      </Link>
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

            </div>

            {/* Closing band — the fit page never dead-ends after the grid. */}
            <Reveal standalone variant="plate" className="mt-12">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <FreeCheckLink />
                <Link href="/pricing" className="inline-flex min-h-11 items-center text-[15px] font-medium text-accent underline underline-offset-4 hover:text-accent-hover">
                  Pricing and comparison
                </Link>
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
    <div className="border-t border-iron-700 px-5 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-iron-700">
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
        Not available yet. We&apos;ll open it when its bank is verified to the same standard as the
        classes above, not before.
      </p>
      <div className="mt-auto pt-3">
        <Badge tone="neutral">Not yet available</Badge>
      </div>
    </Card>
  );
}
