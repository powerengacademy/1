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
import { getLearningOverview } from '@/modules/learning/data';
import { EXAM_WEIGHTINGS, sectionKeyFromTitle } from '@/modules/learning';
import type { ObjectiveNode, SectionNode } from '@/modules/learning';
import { Button, Card, GaugeDial, ProgressBar } from '@/components/ui';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Curriculum' };

// Per-user (focused paper + mastery bands) — never statically cached.
export const dynamic = 'force-dynamic';

/**
 * /curriculum — THE INSTRUMENT LEDGER (Direction A "Full Heat"). The syllabus
 * joined to the learner's real path: an iron summary band with THE one action,
 * engraved paper plates, and chapter instrument cards whose rows carry band
 * ticks + live mastery readouts. Catalog supplies structure/titles/weights;
 * the PATH supplies every number (never synthesized).
 */
export default async function CurriculumPage() {
  const profile = await requireProfile('/curriculum');
  const targetClass = profile.targetClass;
  if (!targetClass) redirect('/onboarding/class');

  const className = CLASS_LEVEL_LABELS[targetClass];
  const course = await getPublishedCourseByClass(targetClass);
  const [bundle, overview] = await Promise.all([
    course ? getCourseBundle(course.slug) : Promise.resolve(null),
    getLearningOverview(),
  ]);
  const tree = bundle ? buildSyllabusTree(bundle.papers, bundle.topics, bundle.lessons) : [];
  const hasContent = tree.length > 0;

  // Join the catalog tree to the learner's path: objectiveId/sectionId ARE
  // catalog topic ids — two Maps give every row its band with zero new plumbing.
  const objByTopicId = new Map<string, ObjectiveNode>();
  for (const s of overview.path.sections) {
    for (const o of s.objectives) objByTopicId.set(o.objectiveId, o);
  }
  const sectionByTopicId = new Map<string, SectionNode>(
    overview.path.sections.map((s) => [s.sectionId, s]),
  );

  const tallies = { solid: 0, shaky: 0, weak: 0, untouched: 0 };
  for (const o of objByTopicId.values()) {
    if (o.band === 'solid' || o.band === 'confirm') tallies.solid += 1;
    else if (o.band === 'shaky') tallies.shaky += 1;
    else if (o.band === 'weak') tallies.weak += 1;
    else tallies.untouched += 1;
  }

  const { resume, solidObjectives, totalObjectives } = overview.path;
  const readiness = overview.readiness;
  const focusedPaperCode = overview.focusedPaperCode;

  if (!hasContent) {
    return (
      <section className="flex flex-col gap-8 py-8">
        <h1 className="sr-only">Curriculum — {className}</h1>
        <EmptyPanelBand className={className} />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-8 py-8">
      <h1 className="sr-only">Curriculum — {className}</h1>
      <CurriculumBand
        className={className}
        focusedPaperCode={focusedPaperCode ?? null}
        readinessScore={readiness.score}
        readinessReady={readiness.ready}
        readinessMessage={readiness.message}
        solid={solidObjectives}
        total={totalObjectives}
        chapters={tree.reduce((n, g) => n + g.topics.length, 0)}
        resume={resume ? { href: resume.href, title: resume.title, reason: resume.reason } : null}
        tallies={tallies}
      />
      {tree.map((group, gi) => {
        const pathSections = overview.path.sections.filter(
          (s) => s.paperId === (group.paper?.id ?? null) || (group.paper?.id != null && s.paperId === group.paper.id),
        );
        return (
          <div key={group.paper?.id ?? `group-${gi}`} className="flex flex-col gap-4">
            <PaperPlate
              label={paperLabel(group.paper?.code ?? null, group.paper?.title ?? 'General objectives')}
              weightLabel={formatWeight(group.weight)}
              solid={pathSections.reduce((n, s) => n + s.solidCount, 0)}
              total={pathSections.reduce((n, s) => n + s.total, 0)}
            />
            <div className="grid gap-4 md:grid-cols-2 md:items-start xl:gap-6">
              {group.topics.map((node) => (
                <ChapterPlate
                  key={node.topic.id}
                  node={node}
                  paperCode={group.paper?.code ?? null}
                  pathSection={sectionByTopicId.get(node.topic.id)}
                  objByTopicId={objByTopicId}
                />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* ---------------------------------------------------------------- helpers */

/** True when this node or ANY descendant carries a lesson. */
function subtreeHasLessons(node: SyllabusNode): boolean {
  return node.lessons.length > 0 || node.children.some(subtreeHasLessons);
}

/** Total objectives (leaf topics) under a node — the honest rollup for headers. */
function countLeaves(node: SyllabusNode): number {
  if (node.children.length === 0) return 1;
  return node.children.reduce((n, c) => n + countLeaves(c), 0);
}

/** Strip the leading "A. " / "13. " key so plates don't double-print it. */
function titleWithoutKey(title: string): string {
  return title.replace(/^\s*[A-Za-z0-9]+\s*\.\s*/, '');
}

const BAND_LABEL: Record<string, string> = {
  solid: 'Solid',
  confirm: 'Solid',
  shaky: 'Shaky',
  weak: 'Needs work',
  untouched: 'Not started',
};

/* ------------------------------------------------------------- components */

function CurriculumBand({
  className,
  focusedPaperCode,
  readinessScore,
  readinessReady,
  readinessMessage,
  solid,
  total,
  chapters,
  resume,
  tallies,
}: {
  className: string;
  focusedPaperCode: string | null;
  readinessScore: number;
  readinessReady: boolean;
  readinessMessage: string;
  solid: number;
  total: number;
  chapters: number;
  resume: { href: string; title: string; reason: string } | null;
  tallies: { solid: number; shaky: number; weak: number; untouched: number };
}) {
  const fresh = solid === 0 && tallies.shaky === 0 && tallies.weak === 0;
  const headline = readinessReady || (total > 0 && solid === total) ? (
    <>
      Every objective <em className="not-italic text-accent-bright">above the line.</em>
    </>
  ) : fresh ? (
    <>
      Every mark on your paper, <em className="not-italic text-accent-bright">mapped.</em>
    </>
  ) : (
    <>
      {total} objectives on your ticket.{' '}
      <em className="not-italic text-accent-bright">{solid} sealed.</em>
    </>
  );

  return (
    <section
      aria-labelledby="curriculum-band-heading"
      className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
    >
      <div className="p-6 md:p-8">
        <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
          Syllabus — {className}
          {focusedPaperCode ? ` · Paper ${focusedPaperCode}` : ''}
        </p>
        <div className="mt-6 grid items-center gap-8 lg:grid-cols-[1fr_320px] xl:grid-cols-[auto_1fr_320px]">
          <div className="hidden w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg xl:block">
            <GaugeDial
              value={fresh ? 0 : readinessScore}
              size={140}
              zoneMode="readiness"
              aria-label={
                fresh ? 'Readiness: first reading pending' : `Readiness ${readinessScore} of 100 marks`
              }
            />
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
              {fresh ? 'First reading pending' : `${readinessScore} of 100 marks · readiness`}
            </p>
          </div>
          <div>
            <h2
              id="curriculum-band-heading"
              className="max-w-[24ch] font-serif text-[28px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[34px] [text-wrap:balance]"
            >
              {headline}
            </h2>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
              {readinessMessage}
            </p>
            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
              <div>
                <dd className="font-mono text-2xl font-semibold text-on-iron">
                  {total > 0 ? solid : '—'}
                  {total > 0 && <span className="text-base text-on-iron-muted">/{total}</span>}
                </dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Objectives solid
                </dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-semibold text-on-iron">
                  {total > 0 ? readinessScore : '—'}
                  {total > 0 && <span className="text-base text-on-iron-muted">/100</span>}
                </dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Readiness
                </dt>
              </div>
              <div>
                <dd className="font-mono text-2xl font-semibold text-on-iron">{chapters}</dd>
                <dt className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
                  Chapters
                </dt>
              </div>
            </dl>
          </div>
          <div className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-5">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
              Next on your path
            </h3>
            <Button asChild size="lg" fullWidth className="mt-3">
              <Link href={resume?.href ?? '/learn'}>
                {resume ? 'Continue your path →' : 'Open your class home →'}
              </Link>
            </Button>
            <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
              {resume ? `${resume.title} — ${resume.reason}` : readinessMessage}
            </p>
          </div>
        </div>
      </div>
      {/* Engraved strip = the band-tick legend + open-loop tallies. */}
      <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-4">
        <LegendCell swatch="bg-success" label="Solid" count={tallies.solid} />
        <LegendCell swatch="bg-warning" label="Shaky" count={tallies.shaky} />
        <LegendCell swatch="bg-danger" label="Needs work" count={tallies.weak} />
        <LegendCell swatch="border border-on-iron/40 bg-transparent" label="Not started" count={tallies.untouched} />
      </dl>
      <div aria-hidden="true" className="h-[3px] bg-iron-700">
        <div
          className="h-full bg-accent-bright"
          style={{ width: `${total > 0 ? Math.round((solid / total) * 100) : 0}%` }}
        />
      </div>
    </section>
  );
}

function LegendCell({ swatch, label, count }: { swatch: string; label: string; count: number }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        <span aria-hidden="true" className={cn('mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]', swatch)} />
        {label} <b className="font-semibold text-on-iron">{count}</b>
      </dd>
    </div>
  );
}

function PaperPlate({
  label,
  weightLabel,
  solid,
  total,
}: {
  label: string;
  weightLabel: string | null;
  solid: number;
  total: number;
}) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-iron px-5 py-4 text-on-iron shadow-md">
      <h2 className="font-serif text-h3 font-semibold text-on-iron">{label}</h2>
      {(weightLabel || total > 0) && (
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
          {weightLabel && (
            <>
              <span className="font-semibold text-on-iron">{weightLabel}</span> of exam
            </>
          )}
          {weightLabel && total > 0 && ' · '}
          {total > 0 && (
            <>
              <b className="font-semibold text-on-iron">{solid}</b>/{total} solid
            </>
          )}
        </p>
      )}
    </header>
  );
}

function ChapterPlate({
  node,
  paperCode,
  pathSection,
  objByTopicId,
}: {
  node: SyllabusNode;
  paperCode: string | null;
  pathSection: SectionNode | undefined;
  objByTopicId: Map<string, ObjectiveNode>;
}) {
  const key = sectionKeyFromTitle(node.topic.title);
  const marks = paperCode && key ? EXAM_WEIGHTINGS[paperCode]?.sections[key] : undefined;
  const weightLabel = formatWeight(node.topic.weight);
  const lessons = node.lessons.length;

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {key && (
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border bg-surface-2 font-mono text-[12px] font-semibold text-text-secondary"
            >
              {key}
            </span>
          )}
          <h3 className="font-serif text-[17px] font-semibold leading-snug text-text">
            {titleWithoutKey(node.topic.title)}
          </h3>
        </div>
        <div className="shrink-0 text-right">
          {marks != null ? (
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
              <span className="text-[15px] font-semibold text-text">{marks}</span> marks
              <span className="sr-only"> of 100 on this paper</span>
            </p>
          ) : weightLabel ? (
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
              ≈<span className="font-semibold text-text">{weightLabel}</span> of paper
            </p>
          ) : null}
          {pathSection && (
            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
              <span className="font-semibold text-text">{pathSection.solidCount}</span>/
              {pathSection.total} solid
            </p>
          )}
        </div>
      </div>
      {pathSection && pathSection.total > 0 && (
        <ProgressBar
          value={Math.round((pathSection.solidCount / pathSection.total) * 100)}
          label={`${node.topic.title}: ${pathSection.solidCount} of ${pathSection.total} objectives solid`}
          className="h-1"
        />
      )}
      <ul className="flex flex-col">
        {lessons > 0 && (
          // Chapters carrying DIRECT lessons keep a reachable link (previously
          // the chapter's own row linked) — one leading row.
          <li className="border-b border-border/60 last:border-0">
            <Link
              href={`/learn/${node.topic.id}`}
              className="group flex min-h-[44px] items-center gap-3 rounded-md py-2 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <BandTick band={objByTopicId.get(node.topic.id)?.band} />
              <span className="flex-1 text-body text-text">
                Chapter lesson{lessons === 1 ? '' : 's'}
              </span>
              <span className="shrink-0 font-mono text-micro uppercase tracking-wide text-text-muted">
                {lessons} lesson{lessons === 1 ? '' : 's'}
              </span>
              <span
                aria-hidden="true"
                className="text-text-muted transition-colors group-hover:text-accent group-focus-visible:text-accent"
              >
                →
              </span>
            </Link>
          </li>
        )}
        {node.children.map((child) => (
          <TopicRow key={child.topic.id} node={child} objByTopicId={objByTopicId} />
        ))}
      </ul>
      {pathSection?.chapterExamReady && pathSection.chapterExamHref && (
        <Link
          href={pathSection.chapterExamHref}
          className={cn(
            'mt-1 inline-flex min-h-[44px] items-center gap-2 self-start rounded-md font-mono text-[11px] uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            pathSection.chapterComplete ? 'text-accent' : 'text-text-secondary hover:text-accent',
          )}
        >
          Chapter exam{pathSection.chapterComplete ? ' — ready' : ''} →
        </Link>
      )}
    </Card>
  );
}

/** Band state tick — color never the sole carrier (aria-labels carry it). */
function BandTick({ band }: { band?: ObjectiveNode['band'] }) {
  const cls =
    band === 'solid' || band === 'confirm'
      ? 'bg-success'
      : band === 'shaky'
        ? 'bg-warning'
        : band === 'weak'
          ? 'bg-danger'
          : 'border border-border-strong bg-transparent';
  return <span aria-hidden="true" className={cn('h-2.5 w-2.5 shrink-0 rounded-full', cls)} />;
}

function TopicRow({
  node,
  objByTopicId,
}: {
  node: SyllabusNode;
  objByTopicId: Map<string, ObjectiveNode>;
}) {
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

  const o = objByTopicId.get(node.topic.id);
  const masteryClass =
    o &&
    (o.band === 'solid' || o.band === 'confirm'
      ? 'text-success-text'
      : o.band === 'shaky'
        ? 'text-warning-text'
        : o.band === 'weak'
          ? 'text-danger-text'
          : 'text-text-muted');

  const rowInner = (
    <>
      <BandTick band={o?.band} />
      <span className="flex-1 text-body text-text">{node.topic.title}</span>
      {o && o.attempts > 0 ? (
        <span className={cn('shrink-0 font-mono text-micro uppercase tracking-wide', masteryClass)}>
          {o.mastery}%
        </span>
      ) : (
        <span className="shrink-0 font-mono text-micro uppercase tracking-wide text-text-muted">
          {trailing}
        </span>
      )}
    </>
  );

  return (
    <>
      <li
        className="border-b border-border/60 last:border-0"
        style={{ paddingLeft: `${Math.max(0, node.depth - 1) * 16}px` }}
      >
        {hasLessons ? (
          // Sweep #8: rows used to link to bare /learn, dumping the click on the
          // generic home with the selection lost — the per-objective lesson
          // route existed all along.
          <Link
            href={`/learn/${node.topic.id}`}
            aria-label={
              o
                ? `${node.topic.title} — ${BAND_LABEL[o.band] ?? 'Not started'}, ${o.mastery}% mastery`
                : undefined
            }
            className="group flex min-h-[44px] items-center gap-3 rounded-md py-2 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {rowInner}
            <span
              aria-hidden="true"
              className="text-text-muted transition-colors group-hover:text-accent group-focus-visible:text-accent"
            >
              →
            </span>
          </Link>
        ) : (
          <div className="flex min-h-[44px] items-center gap-3 py-2">{rowInner}</div>
        )}
      </li>
      {node.children.map((child) => (
        <TopicRow key={child.topic.id} node={child} objByTopicId={objByTopicId} />
      ))}
    </>
  );
}

/** Designed zero state — a new class never sees a dead grey card. */
function EmptyPanelBand({ className }: { className: string }) {
  return (
    <section className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
      <div className="grid items-center gap-8 p-6 md:grid-cols-[auto_1fr] md:p-8">
        <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg">
          <GaugeDial value={0} size={140} zoneMode="readiness" aria-label="First reading pending" />
          <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
            First reading pending
          </p>
        </div>
        <div>
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" /> In preparation — {className}
          </p>
          <h2 className="mt-4 max-w-[24ch] font-serif text-[28px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[34px]">
            Your {className} lessons are being{' '}
            <em className="not-italic text-accent-bright">written.</em>
          </h2>
          <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
            We&apos;re building every objective at real exam weightings — verified by a working power
            engineer before it ships. You can start practicing and building mastery right now.
          </p>
          <div className="mt-5">
            <Button asChild size="lg">
              <Link href="/practice">Start practicing →</Link>
            </Button>
            <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
              Untimed, instant explanations — every answer feeds the gauges these pages will read.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex min-h-11 items-center font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron"
          >
            Go to your dashboard →
          </Link>
        </div>
      </div>
      {/* Flat, un-lit redline base — an honest empty gauge. */}
      <div aria-hidden="true" className="h-[3px] bg-iron-700" />
    </section>
  );
}
