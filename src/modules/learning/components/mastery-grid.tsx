'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui';
import type { LearningPath, ObjectiveNode, SectionNode } from '@/modules/learning';

/**
 * MasteryGrid — "every objective, where you stand" (Part 5.3 of the spec).
 *
 * One uniform cell per objective (not weighted by exam marks), grouped by
 * Unit › [Chapter], colored by band. Gives the learner a structural view of
 * coverage — how many objectives remain in each unit — distinct from the
 * mark-weighted ExamMap.
 *
 * Psychology: self-regulated learning / metacognition (seeing coverage by unit
 * supports "I've barely touched Unit 3" planning); Closure (Gestalt, finishing
 * a unit as a sub-goal); distinct from the exam-weighted ExamMap. (Spec §5.3)
 */

export interface MasteryGridProps {
  sections: LearningPath['sections'];
  onDrill?: (objectiveId: string) => void;
}

const BAND_COLOR: Record<ObjectiveNode['band'] | 'in_progress' | 'available' | 'in_preparation' | 'locked', string> = {
  solid: '#157f4e',   // green — mastered / above the line
  confirm: '#157f4e', // treat as solid visually
  shaky: '#946100',  // amber-gold — above pass line, climbing, not yet solid
  weak: '#c6342a',   // danger red — needs work
  untouched: '#e2ded5', // warm grey — not started
  in_progress: '#946100',
  available: '#e2ded5',
  in_preparation: '#d8d2c6',
  locked: '#d8d2c6',
};

function bandLabel(band: ObjectiveNode['band']): string {
  switch (band) {
    case 'solid':
    case 'confirm':
      return 'Solid';
    case 'shaky':
      return 'Shaky';
    case 'weak':
      return 'Needs work';
    case 'untouched':
      return 'Not started';
  }
}

function ObjectiveCell({
  objective,
  onDrill,
}: {
  objective: ObjectiveNode;
  onDrill?: (id: string) => void;
}) {
  const color = BAND_COLOR[objective.band] ?? '#e2ded5';
  const label = `${objective.title} — ${bandLabel(objective.band)} · ${objective.mastery}%`;
  const isNextResume = objective.isResume;

  const cell = (
    <div
      style={{ backgroundColor: color }}
      title={label}
      className={cn(
        // 44px touch target on mobile (36px on >=sm for desktop density); a
        // hairline so "not started" cells read against the page bg; title=
        // gives a touch-reachable readout (the hover Tooltip is desktop-only).
        'h-11 w-11 cursor-pointer rounded-md border border-border-strong transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 sm:h-9 sm:w-9',
        isNextResume && 'ring-2 ring-accent ring-offset-1',
      )}
      role="button"
      tabIndex={objective.servable ? 0 : -1}
      aria-label={label}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && objective.servable && onDrill) {
          e.preventDefault();
          onDrill(objective.objectiveId);
        }
      }}
      onClick={() => {
        if (objective.servable && onDrill) onDrill(objective.objectiveId);
      }}
    />
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{cell}</TooltipTrigger>
      <TooltipContent>
        <p className="max-w-[200px] text-micro">
          {label}
          {objective.dueReviewCount > 0 && ` · ${objective.dueReviewCount} due`}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

function SectionGroup({
  section,
  onDrill,
}: {
  section: SectionNode;
  onDrill?: (id: string) => void;
}) {
  const solidCount = section.objectives.filter(
    (o) => o.band === 'solid' || o.band === 'confirm',
  ).length;
  return (
    <div className="flex flex-col gap-2">
      {/* Unit / section header */}
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-label uppercase tracking-label text-text-secondary truncate">
          {section.title}
        </span>
        <span className="shrink-0 font-mono text-micro text-text-muted">
          {solidCount}/{section.total}
        </span>
      </div>
      {/* Objectives grid */}
      <div className="flex flex-wrap gap-1.5">
        {section.objectives.map((obj) => (
          <ObjectiveCell key={obj.objectiveId} objective={obj} onDrill={onDrill} />
        ))}
      </div>
    </div>
  );
}

export function MasteryGrid({ sections, onDrill }: MasteryGridProps) {
  const totalObjectives = sections.reduce((n, s) => n + s.total, 0);
  const solidObjectives = sections.reduce(
    (n, s) =>
      n + s.objectives.filter((o) => o.band === 'solid' || o.band === 'confirm').length,
    0,
  );
  const shakyObjectives = sections.reduce(
    (n, s) => n + s.objectives.filter((o) => o.band === 'shaky').length,
    0,
  );
  const weakObjectives = sections.reduce(
    (n, s) => n + s.objectives.filter((o) => o.band === 'weak').length,
    0,
  );
  const untouchedObjectives = sections.reduce(
    (n, s) => n + s.objectives.filter((o) => o.band === 'untouched').length,
    0,
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-col gap-6">
        {/* Counts header */}
        <p className="font-mono text-label text-text-muted">
          {solidObjectives} solid · {shakyObjectives} shaky · {weakObjectives} needs work ·{' '}
          {untouchedObjectives} not started — of {totalObjectives}
        </p>

        {/* Legend */}
        <div className="flex flex-wrap gap-3">
          {([
            ['#157f4e', 'Solid ✓'],
            ['#946100', 'Shaky'],
            ['#c6342a', 'Needs work'],
            ['#e2ded5', 'Not started'],
          ] as const).map(([color, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-sm border border-border"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span className="text-label text-text-muted">{label}</span>
            </div>
          ))}
        </div>

        {/* Sections */}
        {sections.map((section) => (
          <SectionGroup key={section.sectionId} section={section} onDrill={onDrill} />
        ))}
      </div>
    </TooltipProvider>
  );
}
