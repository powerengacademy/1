'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CheckCircle2, Circle, Lock, RotateCcw, CircleDot } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  ProgressBar,
  listContainer,
  listItem,
  reduce,
} from '@/components/ui';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import {
  displayNodeState,
  NODE_STATE_LABEL,
  type LearningPath,
  type NodeState,
  type ObjectiveNode,
  type SectionNode,
} from '@/modules/learning';
import { cn } from '@/lib/utils';

/**
 * @module modules/learning/components/course-map
 * CourseMap — the syllabus as a visual journey (V2 §2.2, CLIMB + MAP).
 *
 * CLIMB view  (< 640px, mobile): a vertical trail spine from start (bottom) to
 *   summit (top). Objectives are circles on the spine; section titles become
 *   sticky band headings. The resume node is larger and highlighted.
 *
 * MAP view  (>= 640px, desktop): an all-at-once grid of square tiles grouped
 *   by section bands. Hover tooltips surface objective details.
 *
 * Both views share the same node-state colour logic and stagger-in animation.
 * Reduced-motion users see the final state instantly — no spring/stagger.
 */

// ---------------------------------------------------------------------------
// Types & props
// ---------------------------------------------------------------------------

export interface CourseMapProps {
  sections: LearningPath['sections'];
  /** Force a view; defaults to CSS breakpoint (< 640px → climb, ≥ 640px → map). */
  view?: 'climb' | 'map';
  /** Text shown on the summit badge. */
  summitLabel?: string;
  /** Called when a servable objective node is clicked. */
  onNodeClick?: (objectiveId: string) => void;
}

// ---------------------------------------------------------------------------
// Node-state → visual style maps (shared between CLIMB and MAP)
// ---------------------------------------------------------------------------

/** Icon for each node state */
const NODE_ICON: Record<NodeState, React.ElementType> = {
  mastered: CheckCircle2,
  needs_review: RotateCcw,
  in_progress: CircleDot,
  available: Circle,
  in_preparation: Lock,
  locked: Lock,
};

/**
 * Tailwind classes applied to each node/tile based on its state.
 * Keys map 1:1 to NodeState values.
 */
const NODE_STYLE: Record<
  NodeState,
  {
    /** bg + text applied to the circle/tile itself */
    base: string;
    /** Extra ring/border modifier */
    ring: string;
  }
> = {
  mastered: {
    base: 'bg-success text-white',
    ring: '',
  },
  needs_review: {
    base: 'bg-surface-1 text-accent border-2 border-accent',
    ring: 'ring-1 ring-warning',
  },
  in_progress: {
    base: 'bg-surface-1 text-accent border-2 border-accent',
    ring: '',
  },
  available: {
    base: 'bg-surface-2 text-text-muted',
    ring: '',
  },
  in_preparation: {
    base: 'bg-surface-2 text-text-muted border-2 border-dashed border-border',
    ring: '',
  },
  locked: {
    base: 'bg-surface-2 text-text-muted',
    ring: '',
  },
};

/** Resume node: larger, indigo fill, soft halo */
const RESUME_STYLE = 'bg-accent text-white ring-4 ring-accent/25';

// Sections arrive already sorted by their DB sort_order from buildLearningPath.
// No title-prefix re-sort needed. (Spec 1.7: use sortOrder, drop title parse.)
function orderSections(sections: SectionNode[]): SectionNode[] {
  return sections; // already sorted by DB sort_order via buildLearningPath
}

// ---------------------------------------------------------------------------
// Derived stats
// ---------------------------------------------------------------------------

function getPathStats(sections: SectionNode[]): {
  solidCount: number;
  totalObjectives: number;
  /** Objectives currently wearing the amber due-review pip. */
  needsReviewCount: number;
} {
  let solidCount = 0;
  let totalObjectives = 0;
  let needsReviewCount = 0;
  for (const s of sections) {
    solidCount += s.solidCount;
    totalObjectives += s.total;
    for (const o of s.objectives) {
      if (o.servable && o.dueReviewCount > 0) needsReviewCount += 1;
    }
  }
  return { solidCount, totalObjectives, needsReviewCount };
}

// ---------------------------------------------------------------------------
// Mini sticky header (CLIMB view only)
// ---------------------------------------------------------------------------

function ClimbHeader({
  solidCount,
  totalObjectives,
  needsReviewCount,
}: {
  solidCount: number;
  totalObjectives: number;
  needsReviewCount: number;
}) {
  const pct = totalObjectives > 0 ? Math.round((solidCount / totalObjectives) * 100) : 0;
  return (
    <div className="sticky top-14 z-10 flex flex-col gap-1.5 border-b border-border/60 bg-bg/95 px-4 py-2 backdrop-blur-sm">
      <p className="font-mono text-[11px] uppercase tracking-widest text-text-muted">
        <span className="font-semibold text-text">{solidCount}</span>
        {' / '}
        {totalObjectives} objectives solid
        {/* The solid count runs on RAW mastery (it matches the green checks
            below); due reviews get their own explained number instead of
            silently deflating "solid" into a same-screen contradiction. */}
        {needsReviewCount > 0 && (
          <span className="text-warning-text">
            {' · '}
            {needsReviewCount} need{needsReviewCount === 1 ? 's' : ''} review
          </span>
        )}
      </p>
      <ProgressBar
        value={pct}
        label={`${solidCount} of ${totalObjectives} objectives mastered`}
        className="h-1"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mastery percentage over every objective (founder spec 2026-07-17):
// 65 or below red · above 65 to below 80 yellow · 80 to 100 green — the same
// lines the engine draws (READINESS_TARGET hole line, SOLID_MASTERY advance
// line). Untouched objectives show a muted dash instead of a red 0: no
// evidence is not a failing grade, and a wall of red over unstarted content
// reads as shame, not signal.
// ---------------------------------------------------------------------------

function MasteryPct({ o }: { o: ObjectiveNode }) {
  if (!o.servable) return null;
  const untouched = o.attempts <= 0 && o.mastery <= 0;
  const tone = untouched
    ? 'text-text-muted'
    : o.mastery >= 80
      ? 'text-success-text'
      : o.mastery >= 65
        ? 'text-warning'
        : 'text-danger';
  return (
    <span
      aria-hidden="true"
      className={cn('font-mono text-[11px] font-bold leading-none tabular-nums', tone)}
    >
      {untouched ? '—' : `${Math.round(o.mastery)}%`}
    </span>
  );
}

// ---------------------------------------------------------------------------
// CLIMB — single objective node (circle on the spine)
// ---------------------------------------------------------------------------

function ClimbNode({
  o,
  onNodeClick,
}: {
  o: ObjectiveNode;
  onNodeClick?: (objectiveId: string) => void;
}) {
  const state = displayNodeState(o);
  const Icon = NODE_ICON[state];
  const { base, ring } = NODE_STYLE[state];

  const circleClasses = cn(
    'relative grid shrink-0 place-items-center rounded-full transition-transform duration-fast',
    // 52px = h-[52px] w-[52px] | 56px = h-14 w-14
    o.isResume ? 'h-14 w-14' : 'h-[52px] w-[52px]',
    o.isResume ? RESUME_STYLE : cn(base, ring),
  );

  const label = o.isResume ? 'Start' : NODE_STATE_LABEL[state];

  const inner = (
    <>
      <MasteryPct o={o} />
      <span className={circleClasses} aria-hidden="true">
        <Icon
          size={o.isResume ? 22 : 18}
          strokeWidth={state === 'mastered' ? 2.5 : 2}
        />
        {/* Due-review amber pip — also shown on a mastered (green) node, which
            keeps its check instead of demoting to the retry icon. */}
        {o.servable && o.dueReviewCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-warning ring-2 ring-bg" />
        )}
      </span>
      {/* Visible caption (sweep #5): an unlabeled circle forced a tap just to
          find out what it was. bg-bg masks the spine line running behind the
          text. aria-hidden — the interactive wrapper carries the full label. */}
      <span
        aria-hidden="true"
        className="flex max-w-[230px] flex-col items-center gap-0.5 rounded bg-bg px-1.5 text-center"
      >
        {o.isResume && (
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
            Start here
          </span>
        )}
        <span className="line-clamp-2 text-[11px] leading-tight text-text-secondary">
          {o.title}
        </span>
      </span>
    </>
  );

  if (!o.servable) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className="flex min-h-[44px] min-w-[44px] cursor-not-allowed flex-col items-center justify-center gap-1 opacity-60"
              aria-disabled="true"
              aria-label={`${o.title} — ${label} (not yet available)`}
            >
              {inner}
            </div>
          </TooltipTrigger>
          <TooltipContent side="right">
            <p className="font-medium">{o.title}</p>
            <p className="text-text-muted">{label} — content coming soon</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Link
      href={`/learn/${o.objectiveId}`}
      onClick={() => onNodeClick?.(o.objectiveId)}
      className={cn(
        'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-xl',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
      )}
      aria-label={`${o.title} — ${label}, ${o.mastery}% mastery`}
    >
      {inner}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// CLIMB — section band heading (sticky as you scroll)
// ---------------------------------------------------------------------------

function ClimbSectionBand({ title }: { title: string }) {
  return (
    <div className="sticky top-[calc(3.5rem+2.25rem)] z-[9] my-1 -mx-2 bg-bg/90 px-4 py-1.5 backdrop-blur-sm">
      <span className="font-mono text-[12px] font-bold uppercase tracking-[0.15em] text-accent">
        {title}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CLIMB — summit badge
// ---------------------------------------------------------------------------

function SummitBadge({ label }: { label: string }) {
  // The goal-gradient endpoint as an iron TICKET PLATE — the product's own
  // forge language instead of an emoji.
  return (
    <div
      className="mx-auto mb-2 flex items-center gap-2.5 rounded-xl bg-iron px-5 py-3 shadow-lg"
      aria-label={`Summit: ${label}`}
    >
      <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-on-iron-muted">
        Summit
      </span>
      <span className="font-serif text-base font-semibold tracking-tight text-on-iron">{label}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CLIMB view — full layout
// ---------------------------------------------------------------------------

function ClimbView({
  sections,
  summitLabel,
  onNodeClick,
  reduced,
}: {
  sections: SectionNode[];
  summitLabel: string;
  onNodeClick?: (objectiveId: string) => void;
  reduced: boolean;
}) {
  const ordered = React.useMemo(() => orderSections(sections), [sections]);
  const { solidCount, totalObjectives, needsReviewCount } = React.useMemo(
    () => getPathStats(ordered),
    [ordered],
  );

  // Flatten all objectives in order, annotated with their section title for band headings
  type FlatItem =
    | { kind: 'band'; sectionId: string; title: string }
    | { kind: 'node'; o: ObjectiveNode; offset: number }
    | { kind: 'chapter'; section: SectionNode };

  const items = React.useMemo<FlatItem[]>(() => {
    const out: FlatItem[] = [];
    for (const s of ordered) {
      out.push({ kind: 'band', sectionId: s.sectionId, title: s.title });
      s.objectives.forEach((o, i) => {
        out.push({ kind: 'node', o, offset: i % 2 === 0 ? -6 : 6 });
      });
      out.push({ kind: 'chapter', section: s });
    }
    return out;
  }, [ordered]);

  const containerVariants = reduced ? reduce(listContainer) : listContainer;
  const itemVariants = reduced ? reduce(listItem) : listItem;

  return (
    <div className="flex flex-col">
      {/* Sticky mini-header */}
      <ClimbHeader
        solidCount={solidCount}
        totalObjectives={totalObjectives}
        needsReviewCount={needsReviewCount}
      />

      {/* Trail */}
      <div className="relative flex flex-col items-center px-4 pb-8 pt-4">
        {/* Vertical spine line — FIRST in DOM and z-0 so it can never paint
            over the summit plate (founder: "a line through the middle of the
            Summit card" — the spine was later in the DOM and struck through
            the plate). */}
        <div
          className="pointer-events-none absolute inset-x-1/2 bottom-0 top-16 z-0 w-px -translate-x-1/2 bg-border"
          aria-hidden="true"
        />

        {/* Summit badge at top — above the spine. */}
        <div className="relative z-[1]">
          <SummitBadge label={summitLabel} />
        </div>

        {/* Nodes + band headings — rendered STATIC: a staggered fade over a
            ~120-item trail took many seconds, leaving the learner staring at
            a bare spine line through empty space. */}
        <div className="relative z-[1] flex w-full flex-col items-center gap-0">
          {items.map((item) => {
            if (item.kind === 'band') {
              return (
                <div key={`band-${item.sectionId}`} className="w-full">
                  <ClimbSectionBand title={item.title} />
                </div>
              );
            }

            if (item.kind === 'chapter') {
              return (
                <div key={`chapter-${item.section.sectionId}`} className="my-2 w-full max-w-xs">
                  <ChapterExamRung section={item.section} />
                </div>
              );
            }

            const { o, offset } = item;
            return (
              <div
                key={o.objectiveId}
                className="relative my-3 flex items-center"
                style={{ marginLeft: offset }}
              >
                <ClimbNode o={o} onNodeClick={onNodeClick} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAP — single objective tile (64×64 square)
// ---------------------------------------------------------------------------

function MapTile({
  o,
  onNodeClick,
}: {
  o: ObjectiveNode;
  onNodeClick?: (objectiveId: string) => void;
}) {
  const state = displayNodeState(o);
  const Icon = NODE_ICON[state];
  const { base, ring } = NODE_STYLE[state];

  const tileClasses = cn(
    'relative grid h-16 w-16 place-items-center rounded-xl transition-[transform,box-shadow] duration-fast',
    o.isResume
      ? cn('bg-accent text-white ring-2 ring-accent ring-offset-2 ring-offset-bg')
      : cn(base, ring),
  );

  const tooltipContent = (
    <div className="flex flex-col gap-0.5">
      <p className="font-medium leading-snug">{o.title}</p>
      <p className="text-text-muted">
        {NODE_STATE_LABEL[state]}
        {o.servable ? ` · ${o.mastery}%` : ''}
      </p>
      {o.isResume && <p className="font-semibold text-accent">Resume here</p>}
    </div>
  );

  const inner = (
    <div className="flex flex-col items-center gap-1">
      <MasteryPct o={o} />
      <div className={tileClasses} aria-hidden="true">
        <Icon size={20} strokeWidth={state === 'mastered' ? 2.5 : 2} />
        {/* Due-review amber pip — also shown on a mastered (green) tile. */}
        {o.servable && o.dueReviewCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-bg" />
        )}
      </div>
    </div>
  );

  // Visible tile caption (sweep #5): unlabeled squares made the map a guessing
  // game — hover was the only way to identify a tile, which touch never gets.
  const caption = (
    <span
      aria-hidden="true"
      className="line-clamp-2 w-full text-center text-[11px] leading-tight text-text-secondary"
    >
      {o.title}
    </span>
  );

  if (!o.servable) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className="flex cursor-not-allowed flex-col items-center gap-1 opacity-60"
              aria-disabled="true"
              aria-label={`${o.title} — ${NODE_STATE_LABEL[state]}`}
            >
              {inner}
              {o.isResume && (
                <span className="font-mono text-[12px] font-semibold uppercase tracking-widest text-accent">
                  Start
                </span>
              )}
              {caption}
            </div>
          </TooltipTrigger>
          <TooltipContent>{tooltipContent}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href={`/learn/${o.objectiveId}`}
            onClick={() => onNodeClick?.(o.objectiveId)}
            className={cn(
              'group flex flex-col items-center gap-1',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-xl',
            )}
            aria-label={`${o.title} — ${NODE_STATE_LABEL[state]}, ${o.mastery}% mastery`}
          >
            <MasteryPct o={o} />
            <motion.div
              className={tileClasses}
              whileHover={{ y: -2, boxShadow: 'var(--shadow-card)' }}
              transition={{ duration: 0.12 }}
            >
              <Icon size={20} strokeWidth={state === 'mastered' ? 2.5 : 2} />
              {o.servable && o.dueReviewCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-bg" />
              )}
            </motion.div>
            {o.isResume && (
              <span className="font-mono text-[12px] font-semibold uppercase tracking-widest text-accent">
                Start
              </span>
            )}
            {caption}
          </Link>
        </TooltipTrigger>
        <TooltipContent>{tooltipContent}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------------------------------------------------------------------------
// Chapter exam rung — surfaced at the end of each section (CLIMB + MAP), making
// the /learn "chapter exams open from the map" promise true.
// ---------------------------------------------------------------------------

function ChapterExamRung({ section }: { section: SectionNode }) {
  // Only when the section has servable questions (chapterExamReady); emphasized once
  // every objective in the section is solid (chapterComplete).
  if (!section.chapterExamReady) return null;
  return (
    <Link
      href={section.chapterExamHref}
      className={cn(
        'flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-label font-semibold transition-colors duration-fast',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
        section.chapterComplete
          ? 'border-accent-line bg-accent-soft text-accent-hover hover:bg-accent/15'
          : 'border-border bg-surface-1 text-text-secondary hover:border-border-strong hover:text-text',
      )}
      aria-label={`Chapter exam for ${section.title}${
        section.chapterComplete ? ' — section complete, ready' : ''
      }`}
    >
      <span>Chapter exam{section.chapterComplete ? ' — ready' : ''}</span>
      <span aria-hidden="true">&rarr;</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// MAP — section band
// ---------------------------------------------------------------------------

function MapSectionBand({
  section,
  onNodeClick,
  reduced,
}: {
  section: SectionNode;
  onNodeClick?: (objectiveId: string) => void;
  reduced: boolean;
}) {
  const containerVariants = reduced ? reduce(listContainer) : listContainer;
  const itemVariants = reduced ? reduce(listItem) : listItem;

  return (
    <div className="flex flex-col gap-3">
      {/* Band header */}
      <div className="flex items-center gap-3">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-text-secondary">
          {section.title}
        </span>
        <div className="flex-1 border-t border-border/50" aria-hidden="true" />
        <span className="font-mono text-[11px] text-text-muted">
          {section.solidCount}/{section.total}
        </span>
      </div>

      {/* Objective tiles — min column width fits the visible captions. */}
      <motion.div
        className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-2 gap-y-4"
        variants={containerVariants}
        initial="initial"
        animate="enter"
      >
        {section.objectives.map((o) => (
          <motion.div key={o.objectiveId} variants={itemVariants}>
            <MapTile o={o} onNodeClick={onNodeClick} />
          </motion.div>
        ))}
      </motion.div>

      <ChapterExamRung section={section} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAP view — full layout
// ---------------------------------------------------------------------------

function MapView({
  sections,
  onNodeClick,
  reduced,
}: {
  sections: SectionNode[];
  onNodeClick?: (objectiveId: string) => void;
  reduced: boolean;
}) {
  const ordered = React.useMemo(() => orderSections(sections), [sections]);

  return (
    <div className="flex flex-col gap-8 py-4">
      {ordered.map((s) => (
        <MapSectionBand
          key={s.sectionId}
          section={s}
          onNodeClick={onNodeClick}
          reduced={reduced}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CourseMap — top-level exported component
// ---------------------------------------------------------------------------

/**
 * CourseMap — the syllabus as a visual journey.
 *
 * CLIMB view  (< 640px default): vertical trail spine with sticky section
 *   headings, objective circles, summit badge, and a mini progress header.
 *
 * MAP view  (≥ 640px default): section-banded grid of 64×64 tiles with
 *   hover tooltips and lift animation.
 *
 * Pass `view` to override the breakpoint-driven default.
 */
export function CourseMap({
  sections,
  view,
  summitLabel = 'Exam-Ready',
  onNodeClick,
}: CourseMapProps) {
  const reduced = useReducedMotionSafe();

  // Forced view (the first-login zones pass one explicitly) — render just it.
  if (view === 'map') {
    return (
      <MapView sections={sections} onNodeClick={onNodeClick} reduced={reduced} />
    );
  }
  if (view === 'climb') {
    return (
      <ClimbView
        sections={sections}
        summitLabel={summitLabel}
        onNodeClick={onNodeClick}
        reduced={reduced}
      />
    );
  }

  /**
   * Breakpoint default (sweep #1): render BOTH views gated by CSS. The old
   * matchMedia-in-an-effect default meant desktop SSR/first paint showed the
   * ~10k-px CLIMB trail, then snapped to MAP after hydration — a visible
   * layout flash on every /learn load. display:none subtrees paint nothing
   * and aren't focusable, so each width sees exactly one view from the very
   * first server-rendered frame.
   */
  return (
    <>
      <div className="sm:hidden">
        <ClimbView
          sections={sections}
          summitLabel={summitLabel}
          onNodeClick={onNodeClick}
          reduced={reduced}
        />
      </div>
      <div className="hidden sm:block">
        <MapView sections={sections} onNodeClick={onNodeClick} reduced={reduced} />
      </div>
    </>
  );
}
