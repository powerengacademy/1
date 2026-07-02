import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListTree } from 'lucide-react';
import Link from 'next/link';
import { Container, SectionHeading, Card, Badge, Stat, Breadcrumb, Button } from '@/components/ui';
import { SITE } from '@/contracts';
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

  return (
    <Container as="div" className="pb-16 pt-8 md:pt-10">
      <Breadcrumb
        items={[
          { label: 'All courses', href: '/courses' },
          { label: classLevelLabel(course.classLevel) },
        ]}
      />

      <SectionHeading
        eyebrow={classLevelLabel(course.classLevel)}
        title={course.title}
        sub={course.subtitle ?? undefined}
        as="h1"
      />

      {course.description && (
        <p className="mt-4 max-w-2xl text-sub text-text-secondary">{course.description}</p>
      )}

      <div className="mt-6 flex flex-wrap gap-6">
        <Stat label="Study time" value={studyHoursLabel(course.estStudyHours)} />
        {questions && <Stat label="Exam" value={questions} />}
        <Stat label="Pass mark" value={`${Math.round(course.passMark * 100)}%`} />
        {/* Same price the index cards teach — the fit decision completes here
            without a bounce to /pricing. */}
        {paperPassPrice(course.classLevel) != null && (
          <Stat label="Per paper — one-time" value={`$${paperPassPrice(course.classLevel)}`} />
        )}
      </div>

      <section aria-labelledby="syllabus-heading" className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="syllabus-heading" className="font-serif text-display-2 font-semibold text-text">
            SOPEEC syllabus
          </h2>
          {papers.length > 0 && (
            <Badge tone="neutral">
              {papers.length} paper{papers.length === 1 ? '' : 's'}
            </Badge>
          )}
        </div>

        {hasSyllabus ? (
          <>
            <SyllabusTree groups={groups} courseSlug={course.slug} />
            {/* Conversion CTA — the syllabus is the highest-intent moment; never dead-end it. */}
            <div className="mt-8 flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/onboarding">Start free</Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/pricing">See Paper &amp; Class Pass pricing</Link>
                </Button>
              </div>
              {/* Guarantee adjacency (trust law 0.4) — same sentence the catalog
                  cards carry. */}
              <p className="text-center text-body-sm text-text-secondary">
                One payment, yours until you pass — a failed exam reopens your access free
              </p>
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

      <Card variant="feature" padding="lg" className="mt-10">
        <p className="text-body text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
      </Card>

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- static, server-generated JSON-LD
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd(course)) }}
      />
    </Container>
  );
}
