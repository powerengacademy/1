import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CLASS_LEVEL_LABELS, requireProfile } from '@/modules/auth';
import {
  buildSyllabusTree,
  formatWeight,
  getCourseBundle,
  getPublishedCourseByClass,
  paperLabel,
  type SyllabusNode,
} from '@/modules/catalog';
import { Badge, Button, Card, Eyebrow } from '@/components/ui';

export const metadata: Metadata = { title: 'Curriculum' };

/**
 * The curriculum view for the learner's selected class — the organized
 * lessons/topics wired to the content tables. Until Phase 4 fills the bank it
 * shows a graceful "in preparation" state with the live ways to study now.
 */
export default async function CurriculumPage() {
  const profile = await requireProfile('/curriculum');
  const targetClass = profile.targetClass;
  if (!targetClass) redirect('/onboarding/class');

  const className = CLASS_LEVEL_LABELS[targetClass];
  const course = await getPublishedCourseByClass(targetClass);
  const bundle = course ? await getCourseBundle(course.slug) : null;
  const tree = bundle ? buildSyllabusTree(bundle.papers, bundle.topics, bundle.lessons) : [];
  const hasContent = tree.length > 0;

  return (
    <section className="flex flex-col gap-8 py-10">
      <header className="flex flex-col gap-2">
        <Eyebrow>Your curriculum</Eyebrow>
        <h1 className="font-serif text-display-2 font-semibold text-text">{className}</h1>
        <p className="max-w-prose text-body text-text-secondary">
          {course?.subtitle ??
            "Every objective on the SOPEEC syllabus for your ticket, organized the way you'll be examined."}
        </p>
        {hasContent && (
          <Button asChild className="mt-2 min-h-[44px] self-start">
            <Link href="/learn">Continue learning →</Link>
          </Button>
        )}
      </header>

      {hasContent ? (
        <div className="flex flex-col gap-6">
          {tree.map((group, gi) => (
            <Card key={group.paper?.id ?? `group-${gi}`} padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-h3 font-semibold text-text">
                  {paperLabel(group.paper?.code ?? null, group.paper?.title ?? 'General objectives')}
                </h2>
                {formatWeight(group.weight) && (
                  <Badge tone="amber">{formatWeight(group.weight)} of exam</Badge>
                )}
              </div>
              <ul className="flex flex-col gap-1">
                {group.topics.map((node) => (
                  <TopicRow key={node.topic.id} node={node} />
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <Card padding="lg" className="flex flex-col items-start gap-4">
          <Badge tone="neutral">In preparation</Badge>
          <h2 className="font-serif text-h3 font-semibold text-text">
            Your {className} lessons are being written
          </h2>
          <p className="max-w-prose text-body text-text-secondary">
            We&apos;re building every objective at real exam weightings — verified by a working power
            engineer before it ships. In the meantime, you can start practicing and building mastery
            right now.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/practice">Start practicing</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/dashboard">Go to dashboard</Link>
            </Button>
          </div>
        </Card>
      )}
    </section>
  );
}

/**
 * A single syllabus topic row, indented by depth. Shows the lessons attached
 * DIRECTLY to this topic — descendants render their own rows, so a rolled-up
 * subtree count here would double-state what's already listed below.
 */
/** True when this node or ANY descendant carries a lesson. */
function subtreeHasLessons(node: SyllabusNode): boolean {
  return node.lessons.length > 0 || node.children.some(subtreeHasLessons);
}

/** Total objectives (leaf topics) under a node — the honest rollup for headers. */
function countLeaves(node: SyllabusNode): number {
  if (node.children.length === 0) return 1;
  return node.children.reduce((n, c) => n + countLeaves(c), 0);
}

function TopicRow({ node }: { node: SyllabusNode }) {
  const lessons = node.lessons.length;
  const hasLessons = lessons > 0;
  const isHeader = node.children.length > 0;
  // Sweep #15: section headers used to print "SOON" whenever THEY had no direct
  // lesson — directly above children each marked "1 LESSON". A header is only
  // "soon" when its whole subtree is empty; populated headers get a rollup.
  const trailing = hasLessons
    ? `${lessons} lesson${lessons === 1 ? '' : 's'}`
    : isHeader
      ? subtreeHasLessons(node)
        ? `${countLeaves(node)} objectives`
        : 'soon'
      : 'soon';
  const rowInner = (
    <>
      <span className="text-body text-text">{node.topic.title}</span>
      <span className="shrink-0 font-mono text-micro uppercase tracking-wide text-text-muted">
        {trailing}
      </span>
    </>
  );
  return (
    <>
      <li
        className="border-b border-border/60 last:border-0"
        style={{ paddingLeft: `${node.depth * 16}px` }}
      >
        {hasLessons ? (
          // Sweep #8: rows used to link to bare /learn, dumping the click on the
          // generic home with the selection lost — the per-objective lesson
          // route existed all along.
          <Link
            href={`/learn/${node.topic.id}`}
            className="flex min-h-[44px] items-center justify-between gap-3 rounded-md py-2 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {rowInner}
          </Link>
        ) : (
          <div className="flex items-center justify-between gap-3 py-2">{rowInner}</div>
        )}
      </li>
      {node.children.map((child) => (
        <TopicRow key={child.topic.id} node={child} />
      ))}
    </>
  );
}
