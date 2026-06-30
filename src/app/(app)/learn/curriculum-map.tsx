'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CheckCircle2, Circle, CircleDot, Lock, RotateCcw, type LucideIcon } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  ProgressRing,
  listContainer,
  listItem,
  reduce,
  useReducedMotionSafe,
} from '@/components/ui';
import {
  displayNodeState,
  NODE_STATE_LABEL,
  type LearningPath,
  type NodeState,
  type ObjectiveNode,
} from '@/modules/learning';
import { cn } from '@/lib/utils';

/**
 * CurriculumMap — the syllabus as an OPT-IN node map. Sections collapse by default
 * (cognitive load), so the Class Home lands on TODAY, not a 16-chapter scroll. The
 * resume chapter opens by default. Each objective is a NODE with a visible state
 * (mastered / review due / in progress / not started / in preparation), reusing
 * the engine's computed status — no prerequisite gating (the path stays open).
 */

const NODE_GLYPH: Record<NodeState, LucideIcon> = {
  mastered: CheckCircle2,
  needs_review: RotateCcw,
  in_progress: CircleDot,
  available: Circle,
  in_preparation: Lock,
  locked: Lock,
};

const NODE_CLASS: Record<NodeState, string> = {
  mastered: 'bg-success-soft text-success-text',
  needs_review: 'bg-accent-soft text-accent',
  in_progress: 'bg-accent-soft text-accent',
  available: 'bg-surface-2 text-text-muted',
  in_preparation: 'bg-surface-2 text-text-muted',
  locked: 'bg-surface-2 text-text-muted',
};

/**
 * Curriculum order from a section title's leading token (V2 §5.6): "13. Boilers"
 * → 13, "K. Boilers" → letter rank. Numeric prefixes sort numerically (so 2 < 13);
 * alpha prefixes sort after numbers, by their letter. Untokenized titles sort last
 * but keep their relative position. This corrects the out-of-order render (1,19,13,…)
 * WITHOUT touching the upstream data function — the sort lives in the view only.
 */
export function curriculumOrder(title: string): number {
  const m = title.match(/^\s*([A-Za-z0-9]+)\s*\.\s/);
  const token = m?.[1];
  if (!token) return Number.MAX_SAFE_INTEGER;
  if (/^\d+$/.test(token)) return Number(token);
  // Alpha sections (e.g. "K") rank after numeric ones, alphabetically.
  return 1_000_000 + token.toUpperCase().charCodeAt(0);
}

/** Sections in curriculum order (stable), parsed from each title's leading token. */
export function orderSections<T extends { title: string }>(sections: readonly T[]): T[] {
  return sections
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      const d = curriculumOrder(a.s.title) - curriculumOrder(b.s.title);
      return d !== 0 ? d : a.i - b.i;
    })
    .map(({ s }) => s);
}

export function CurriculumMap({
  sections,
  defaultOpen = [],
}: {
  sections: LearningPath['sections'];
  defaultOpen?: string[];
}) {
  const ordered = React.useMemo(() => orderSections(sections), [sections]);
  return (
    <Accordion type="multiple" defaultValue={defaultOpen} className="flex flex-col gap-2">
      {ordered.map((s) => (
        <AccordionItem key={s.sectionId} value={s.sectionId}>
          <AccordionTrigger>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2">
              <span>{s.title}</span>
              <span className="font-mono text-micro uppercase tracking-wide text-text-muted">
                {s.solidCount}/{s.total} solid{s.chapterComplete ? ' · cleared' : ''}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            {s.chapterExamReady && (
              <Link
                href={s.chapterExamHref}
                className="mb-2 inline-block font-mono text-micro uppercase tracking-wide text-accent underline-offset-4 hover:underline"
              >
                Chapter exam →
              </Link>
            )}
            <ul className="flex flex-col">
              {s.objectives.map((o) => (
                <NodeRow key={o.objectiveId} o={o} />
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function NodeRow({ o }: { o: ObjectiveNode }) {
  const state = displayNodeState(o);
  const Glyph = NODE_GLYPH[state];
  const content = (
    <>
      <span
        className={cn(
          'grid h-7 w-7 shrink-0 place-items-center rounded-full',
          NODE_CLASS[state],
        )}
      >
        <Glyph size={15} aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate text-body text-text', o.isResume && 'font-semibold')}>
          {o.title}
        </span>
        <span className="text-label text-text-secondary">
          {NODE_STATE_LABEL[state]}
          {o.servable ? ` · ${o.mastery}%` : ''}
          {o.dueReviewCount > 0 ? ` · ${o.dueReviewCount} due` : ''}
        </span>
      </span>
    </>
  );

  return (
    <li
      className={cn(
        'flex items-center gap-3 border-b border-border/50 py-2.5 last:border-0',
        o.isResume && 'rounded-md bg-accent-soft px-2',
      )}
    >
      {o.servable ? (
        <Link
          href={`/learn/${o.objectiveId}`}
          className="flex min-h-[44px] flex-1 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          {content}
        </Link>
      ) : (
        <div className="flex flex-1 items-center gap-3 opacity-80" aria-disabled="true">
          {content}
        </div>
      )}
    </li>
  );
}

/* ----------------------------------------------------------------------------
 * Client presentational layer for the (server) Class Home. Co-located here so the
 * page stays a server component while the animated bits (ring sweep + staggered
 * card entrance) run on the client. All reduced-motion-safe via the shared module.
 * ------------------------------------------------------------------------- */

/**
 * ReadinessRing — the bright, prominent animated readiness dial for the class
 * header (V2 §6). Wraps the shared ProgressRing (spring sweep + mono count-up) and
 * pairs it with a short label/value. `ready` shows a settled "Ready" cap.
 */
export function ReadinessRing({
  score,
  ready,
  size = 96,
}: {
  score: number;
  ready: boolean;
  size?: number;
}) {
  return (
    <div className="flex items-center gap-3">
      <ProgressRing value={score} size={size} thickness={9} label="Readiness to exam-ready" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="font-mono text-micro uppercase tracking-label text-text-muted">
          Readiness
        </span>
        <span className="truncate font-serif text-h3 font-semibold text-text">
          {ready ? 'Exam-ready' : 'On the climb'}
        </span>
      </span>
    </div>
  );
}

/**
 * Entrance — a staggered fade-up container for the Class Home cards (V2 §4, 60ms
 * stagger). Renders instantly to its final state under prefers-reduced-motion.
 * Children are wrapped in <EntranceItem> to participate in the stagger.
 */
export function Entrance({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.div
      className={className}
      variants={reduced ? reduce(listContainer) : listContainer}
      initial="initial"
      animate="enter"
    >
      {children}
    </motion.div>
  );
}

/** A single staggered child of <Entrance>. */
export function EntranceItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.div className={className} variants={reduced ? reduce(listItem) : listItem}>
      {children}
    </motion.div>
  );
}
