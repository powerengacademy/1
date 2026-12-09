import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
// The ONE marketing surface that renders math (rehype-katex below): the public
// lesson preview. Scoped here (katex.min.css left the root layout) so the rest
// of the marketing site never downloads the KaTeX stylesheet.
import 'katex/dist/katex.min.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import Link from 'next/link';
import { Clock, BookOpen } from 'lucide-react';
import { Container, Breadcrumb, Badge, Button, Callout } from '@/components/ui';
import { rehypeTechnicalText } from '@/lib/technical-text';
import { ReadingRedline } from '@/components/marketing/reading-redline';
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
  params: { paper: string; lessonSlug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const course = await getPublishedCourseBySlug(params.paper);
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
  const course = await getPublishedCourseBySlug(params.paper);
  if (!course) notFound();

  const found = await getPublishedLessonBySlug(course.id, params.lessonSlug);
  if (!found) notFound();

  const { lesson, topic } = found;

  return (
    <Container as="div" className="pb-16 pt-8 md:pt-10">
      {/* Long-form funnel read — same scroll-progress instrument as blog posts. */}
      <ReadingRedline />
      <Breadcrumb
        items={[
          { label: 'All courses', href: '/courses' },
          { label: classLevelLabel(course.classLevel), href: `/courses#${course.slug}` },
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
              // Typographic pass AFTER KaTeX — same pipeline as the app's
              // lesson runner/reader, so the public preview matches.
              rehypePlugins={[rehypeKatex, rehypeTechnicalText]}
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

      {/* Conversion CTA — this public lesson is the free taste; route to the
          funnel. The iron next-action band — the one consistent instrument every
          long read on the site funnels through. */}
      <section className="mt-10 max-w-prose overflow-hidden rounded-2xl bg-iron text-on-iron">
        <div className="p-6 sm:p-8">
          <p className="flex items-center gap-2 font-mono text-label uppercase tracking-label text-on-iron-muted">
            <span aria-hidden="true" className="inline-block h-3 w-[3px] rounded-sm bg-danger" />
            Next action
          </p>
          <h2 className="mt-3 font-serif text-display-2 font-semibold text-on-iron">
            This lesson is free.
          </h2>
          <p className="mt-2 text-body text-on-iron-muted">
            The full {classLevelLabel(course.classLevel)} course has every guided lesson, the complete
            audited question bank, spaced-repetition review, and the {CONTENT_FACTS.examSimQuestions}
            -question exam simulator — yours until you pass.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/onboarding">Start your path free</Link>
            </Button>
            <Link
              href="/pricing"
              className="inline-flex min-h-[44px] items-center font-medium text-accent-bright underline underline-offset-4"
            >
              See pricing
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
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
