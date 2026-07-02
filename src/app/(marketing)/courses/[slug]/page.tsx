import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListTree } from 'lucide-react';
import Link from 'next/link';
import { Container, Breadcrumb, Button, GaugeDial } from '@/components/ui';
import { CONTENT_FACTS, SITE } from '@/contracts';
import {
  getCourseBundle,
  getPublishedCourseBySlug,
  buildSyllabusTree,
  classLevelLabel,
  studyHoursLabel,
  examQuestionsLabel,
  courseJsonLd,
} from '@/modules/catalog';
import { absoluteUrl } from '@/modules/marketing';
import { SyllabusTree } from '@/modules/catalog/components/syllabus-tree';
import { EmptyState } from '@/modules/catalog/components/empty-state';
import { paperPassPrice } from '@/modules/payments/pricing';

// Course detail reads request-bound, RLS-scoped Supabase data; render per request.
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const course = await getPublishedCourseBySlug(params.slug);
  if (!course) {
    return { title: 'Course not found' };
  }
  const description =
    course.description ??
    course.subtitle ??
    `${classLevelLabel(course.classLevel)} power engineering at ${SITE.name}.`;
  const url = absoluteUrl(`/courses/${course.slug}`);
  return {
    title: course.title,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${course.title} · ${SITE.name}`, description, url, type: 'website' },
  };
}

export default async function CourseDetailPage({ params }: PageProps) {
  const bundle = await getCourseBundle(params.slug);
  if (!bundle) notFound();

  const { course, papers, topics, lessons } = bundle;
  const groups = buildSyllabusTree(papers, topics, lessons);
  const hasSyllabus = groups.length > 0;
  const questions = examQuestionsLabel(course.examQuestionCount);
  const passPct = Math.round(course.passMark * 100);
  // Chapters = PanGlobal units (sections); objectives = the leaves under them.
  // NEVER lessons.length here — anon RLS exposes only the free previews, so
  // that count would lie on a public page.
  const chapterCount = topics.filter((t) => t.parentTopicId === null).length;
  const objectiveCount = topics.length - chapterCount;
  const price = paperPassPrice(course.classLevel);

  return (
    <Container as="div" className="pb-16 pt-8 md:pt-10">
      <Breadcrumb
        items={[
          { label: 'All courses', href: '/courses' },
          { label: classLevelLabel(course.classLevel) },
        ]}
      />

      {/* THE COURSE MASTHEAD — an iron control band: ghost gauge (the reading
          not yet taken, the pass line already drawn), the real counts, ONE
          enroll action with its contract. */}
      <section
        aria-labelledby="course-heading"
        className="mt-4 overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="p-6 md:p-8">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            {classLevelLabel(course.classLevel)} — SOPEEC
          </p>
          <div className="mt-6 grid items-center gap-8 lg:grid-cols-[auto_1fr] xl:grid-cols-[auto_1fr_320px]">
            {/* The instrument — first reading pending, the line to beat drawn. */}
            <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg">
              <GaugeDial
                value={0}
                size={176}
                zoneMode="readiness"
                aria-label={`Pass line at ${passPct} of 100 marks — first reading pending`}
              />
              <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
                First reading pending · pass line {passPct}
              </p>
            </div>
            <div className="min-w-0">
              {/* DB title — never split dynamic strings; the band's one accent
                  lives on the pass-mark readout. */}
              <h1
                id="course-heading"
                className="max-w-[22ch] font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]"
              >
                {course.title}
              </h1>
              {course.subtitle && (
                <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
                  {course.subtitle}
                </p>
              )}
              {course.description && (
                <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
                  {course.description}
                </p>
              )}
              <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                {(course.estStudyHours ?? 0) > 0 && (
                  <div>
                    <dd className="font-mono text-2xl font-semibold text-on-iron">
                      {studyHoursLabel(course.estStudyHours)}
                    </dd>
                    <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                      Study time
                    </dt>
                  </div>
                )}
                {questions && (
                  <div>
                    <dd className="font-mono text-2xl font-semibold text-on-iron">{questions}</dd>
                    <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                      Exam
                    </dt>
                  </div>
                )}
                <div>
                  <dd className="font-mono text-2xl font-semibold text-accent-bright">{passPct}%</dd>
                  <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                    Pass mark
                  </dt>
                </div>
              </dl>
            </div>
            {/* The steering wheel — the one action, its price, its contract. */}
            <div className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-5">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
                Next best action
              </h2>
              {price != null && (
                <>
                  <p className="mt-3 font-mono text-2xl font-semibold text-on-iron">${price}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                    Per paper — one-time
                  </p>
                </>
              )}
              <Button asChild size="lg" fullWidth className="mt-3 focus-visible:ring-offset-iron">
                <Link href="/onboarding">Start free</Link>
              </Button>
              <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
                One payment, yours until you pass — a failed exam reopens your access free
              </p>
              <Link
                href="/pricing"
                className="mt-3 inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
              >
                See Paper &amp; Class Pass pricing →
              </Link>
            </div>
          </div>
        </div>
        {/* Engraved counts — never zeros (cells hide instead). */}
        {hasSyllabus ? (
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
            <DetailStripCell label="Papers">{papers.length}</DetailStripCell>
            <DetailStripCell label="Chapters">{chapterCount}</DetailStripCell>
            <DetailStripCell label="Objectives">{objectiveCount}</DetailStripCell>
            <DetailStripCell label="Simulator">{CONTENT_FACTS.examSimQuestions}-Q</DetailStripCell>
          </dl>
        ) : (
          <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800">
            <DetailStripCell label="Pass mark">{passPct}%</DetailStripCell>
            <DetailStripCell label="Simulator">{CONTENT_FACTS.examSimQuestions}-Q</DetailStripCell>
          </dl>
        )}
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
        </div>
      </section>

      <section aria-labelledby="syllabus-heading" className="mt-10">
        <div className="mb-4 flex items-baseline gap-3">
          <h2 id="syllabus-heading" className="font-serif text-h3 font-semibold text-text">
            SOPEEC syllabus
          </h2>
          {papers.length > 0 && (
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
              {papers.length} paper{papers.length === 1 ? '' : 's'}
            </span>
          )}
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>

        {hasSyllabus ? (
          <>
            <SyllabusTree groups={groups} courseSlug={course.slug} />
            {/* Quiet repeat after the ledger scan — the masthead's action box
                owns the page's primary (audit: two solid primaries stacked). */}
            <div className="mt-8 flex justify-center">
              <Button asChild size="lg" variant="ghost">
                <Link href="/onboarding">Start free</Link>
              </Button>
            </div>
          </>
        ) : (
          <EmptyState
            icon={<ListTree size={32} aria-hidden="true" />}
            title="Syllabus coming soon"
            message="The full syllabus tree, paper breakdown, and exam weightings for this class are being built and verified. Check back shortly."
          >
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button asChild>
                <Link href="/onboarding">Start studying free</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/pricing">See plans</Link>
              </Button>
            </div>
          </EmptyState>
        )}
      </section>

      <div className="mt-10 border-t border-border pt-6">
        <p className="text-body-sm text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
      </div>

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- static, server-generated JSON-LD
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd(course)) }}
      />
    </Container>
  );
}

/** Engraved readout cell for the masthead strip (ControlBand recipe). */
function DetailStripCell({ label, children }: { label: string; children: React.ReactNode }) {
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
