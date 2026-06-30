import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import Link from 'next/link';
import { Clock, BookOpen } from 'lucide-react';
import { Container, Breadcrumb, Badge, Button, Callout } from '@/components/ui';
import { ReportProblem } from '@/components/feedback/report-problem';
import { CONTENT_FACTS, SITE } from '@/contracts';
import {
  getPublishedCourseBySlug,
  getPublishedLessonBySlug,
  classLevelLabel,
} from '@/modules/catalog';
import { absoluteUrl } from '@/modules/marketing';
import { EmptyState } from '@/modules/catalog/components/empty-state';

// Lesson view reads request-bound, RLS-scoped Supabase data; render per request.
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { slug: string; lessonSlug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const course = await getPublishedCourseBySlug(params.slug);
  if (!course) return { title: 'Lesson not found' };
  const found = await getPublishedLessonBySlug(course.id, params.lessonSlug);
  if (!found) return { title: 'Lesson not found' };
  const description = found.lesson.summary ?? `${found.lesson.title} — ${course.title}.`;
  const url = absoluteUrl(`/courses/${course.slug}/lessons/${found.lesson.slug}`);
  return {
    title: `${found.lesson.title} · ${course.title}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${found.lesson.title} · ${SITE.name}`,
      description,
      url,
      type: 'article',
    },
  };
}

export default async function LessonPage({ params }: PageProps) {
  const course = await getPublishedCourseBySlug(params.slug);
  if (!course) notFound();

  const found = await getPublishedLessonBySlug(course.id, params.lessonSlug);
  if (!found) notFound();

  const { lesson, topic } = found;

  return (
    <Container as="div" className="pb-16 pt-8 md:pt-10">
      <Breadcrumb
        items={[
          { label: 'All courses', href: '/courses' },
          { label: classLevelLabel(course.classLevel), href: `/courses/${course.slug}` },
          { label: lesson.title },
        ]}
      />

      <article className="max-w-prose">
        <header className="mb-6 flex flex-col gap-3">
          <h1 className="font-serif text-display-2 font-semibold leading-tight text-text">{lesson.title}</h1>
          {lesson.summary && <p className="text-sub text-text-secondary">{lesson.summary}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {lesson.estMinutes != null && lesson.estMinutes > 0 && (
              <Badge tone="neutral">
                <Clock size={12} aria-hidden="true" />
                {lesson.estMinutes} min read
              </Badge>
            )}
            <Badge tone="amber" mono>
              {classLevelLabel(course.classLevel)}
            </Badge>
          </div>
        </header>

        {lesson.body && lesson.body.trim().length > 0 ? (
          <div className="prose max-w-none text-body-lg text-text prose-headings:font-serif prose-headings:text-text prose-p:text-text-secondary prose-a:text-accent prose-strong:text-text prose-li:text-text-secondary">
            {/* react-markdown (not MDX) so LaTeX braces in `\frac{}{}` aren't parsed
                as JSX expressions; remark-math + rehype-katex render $…$ / $$…$$. */}
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {lesson.body}
            </ReactMarkdown>
          </div>
        ) : (
          <EmptyState
            icon={<BookOpen size={32} aria-hidden="true" />}
            title="Lesson coming soon"
            message="This lesson is being written and verified by a certified power engineer. Check back shortly."
          />
        )}
      </article>

      {/* Conversion CTA — this public lesson is the free taste; route to the funnel. */}
      <section className="mt-10 max-w-prose rounded-2xl border border-accent-line bg-accent-soft p-6 sm:p-8">
        <h2 className="font-serif text-display-2 font-semibold text-text">This lesson is free.</h2>
        <p className="mt-2 text-body text-text-secondary">
          The full {classLevelLabel(course.classLevel)} course has every guided lesson, the complete
          audited question bank, spaced-repetition review, and the {CONTENT_FACTS.examSimQuestions}
          -question exam simulator — yours until you pass.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/onboarding">Start your path free</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/pricing">See pricing</Link>
          </Button>
        </div>
      </section>

      <div className="mt-6 flex max-w-prose justify-end">
        <ReportProblem kind="lesson" itemRef={topic.id} />
      </div>

      <Callout tone="neutral" className="mt-4 max-w-prose">
        {SITE.notAffiliatedDisclaimer}
      </Callout>
    </Container>
  );
}
