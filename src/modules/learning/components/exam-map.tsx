'use client';

/**
 * @module modules/learning/components/exam-map
 * ExamMap — the 100-mark exam grid (Part 5.1 of COMPLETE_EXPERIENCE_SPEC.md).
 *
 * A 10×10 grid where each cell represents one mark from the real paper.
 * Cells are colored by mastery band (solid/shaky/weak/untouched+confirm=grey),
 * grouped into contiguous objective blocks allocated proportionally via
 * largest-remainder distribution to exactly 100 cells.
 *
 * Psychology: "marks you can count on" mental-accounting framing (Thaler);
 * goal-gradient as green fills from left-to-right; honest prediction caption
 * guards against over-confidence.
 */

import * as React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ExamMapObjective {
  objectiveId: string;
  title: string;
  band: 'solid' | 'shaky' | 'weak' | 'untouched' | 'confirm';
  mastery: number; // 0–100
  sectionKey: string; // e.g. "K", "B4", "13" — matches sectionWeights keys
  sectionTitle: string;
}

export interface ExamMapProps {
  objectives: ExamMapObjective[];
  /** 0–100 overall readiness prediction. */
  readinessPct: number;
  /** Section marks from EXAM_WEIGHTINGS for the learner's paper (sectionKey → mark count). */
  sectionWeights: Record<string, number>;
  /** Route to drill when tapping a cell (receives objectiveId). */
  onDrill?: (objectiveId: string) => void;
  /** Paper label for the header, e.g. "Paper 4A". */
  paperLabel?: string;
}

// ---------------------------------------------------------------------------
// Band → visual palette
// ---------------------------------------------------------------------------

/** Fill colour per band. Intentionally avoids Tailwind dynamic classes so PurgeCSS
 *  keeps them all — use inline style or the explicit classes below. */
const BAND_COLOR: Record<ExamMapObjective['band'] | 'unassigned', string> = {
  solid: '#157f4e', // green / bg-success — above the line
  shaky: '#946100', // amber-gold — climbing
  weak: '#c6342a', // danger red / bg-danger — needs work
  untouched: '#e2ded5', // warm grey / bg-surface-3
  confirm: '#e2ded5', // treated as untouched visually
  unassigned: '#e2ded5',
};

/** Accessible text label for legend + screen readers */
const BAND_LABEL: Record<ExamMapObjective['band'], string> = {
  solid: 'Solid',
  shaky: 'Shaky',
  weak: 'Needs work',
  untouched: 'Not yet tested',
  confirm: 'Not yet tested',
};

// ---------------------------------------------------------------------------
// Largest-remainder distribution
// ---------------------------------------------------------------------------

/**
 * Distribute `total` integers proportionally across `weights`, rounding
 * via the largest-remainder method so the sum equals `total` exactly.
 * Input weights may be any non-negative numbers; zero-weight items get 0.
 */
function largestRemainder(weights: number[], total: number): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum === 0) {
    // Equal distribution
    const base = Math.floor(total / weights.length);
    const remainder = total - base * weights.length;
    return weights.map((_, i) => base + (i < remainder ? 1 : 0));
  }

  const exact = weights.map((w) => (w / weightSum) * total);
  const floors = exact.map(Math.floor);
  const remainders = exact.map((v, i) => v - (floors[i] ?? 0));

  const deficit = total - floors.reduce((a, b) => a + b, 0);

  // Indices sorted by largest fractional remainder descending
  const sorted = remainders
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r - a.r || a.i - b.i);

  const result = floors.map((f) => f);
  for (let k = 0; k < deficit; k++) {
    const entry = sorted[k];
    if (entry !== undefined) {
      result[entry.i] = (result[entry.i] ?? 0) + 1;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Cell allocation algorithm
// ---------------------------------------------------------------------------

interface AllocatedObjective {
  objective: ExamMapObjective;
  marks: number; // number of cells this objective occupies
}

interface AllocatedCell {
  /** null means unassigned padding */
  objective: ExamMapObjective | null;
  /** Index within the objective's block (0-based, for boundary detection) */
  blockIndex: number;
  blockSize: number;
  isFirstInBlock: boolean;
  isLastInBlock: boolean;
}

/**
 * Allocate exactly 100 cells to objectives using the two-step largest-
 * remainder approach described in the spec:
 * 1. Distribute each section's marks across its objectives (equal within section,
 *    largest-remainder so they sum to section's weight).
 * 2. Scale section sums to exactly 100 via largest-remainder.
 */
function allocateCells(
  objectives: ExamMapObjective[],
  sectionWeights: Record<string, number>,
): AllocatedObjective[] {
  if (objectives.length === 0) return [];

  // Group objectives by sectionKey, preserving encounter order for sections
  const sectionOrder: string[] = [];
  const sectionObjectives: Record<string, ExamMapObjective[]> = {};
  for (const obj of objectives) {
    if (!(obj.sectionKey in sectionObjectives)) {
      sectionOrder.push(obj.sectionKey);
      sectionObjectives[obj.sectionKey] = [];
    }
    // Safe: we just ensured the array exists above
    (sectionObjectives[obj.sectionKey] as ExamMapObjective[]).push(obj);
  }

  // Step 1: distribute section marks to objectives within each section.
  // Each objective's raw weight inside its section is equal (1 each), so
  // we use largestRemainder with uniform weights.
  const sectionTotalRaw: Record<string, number> = {};
  const objectiveMarksRaw: Record<string, number> = {}; // objectiveId → marks before step-2 scaling

  for (const key of sectionOrder) {
    const objs: ExamMapObjective[] = sectionObjectives[key] ?? [];
    const sectionMark = sectionWeights[key] ?? 0;
    if (sectionMark <= 0 || objs.length === 0) {
      // Fallback: give each objective 1 raw mark so they appear on the map
      objs.forEach((o) => { objectiveMarksRaw[o.objectiveId] = 1; });
      sectionTotalRaw[key] = objs.length;
      continue;
    }
    // Distribute sectionMark equally across objs (largest-remainder)
    const uniform = new Array<number>(objs.length).fill(1);
    const dist = largestRemainder(uniform, sectionMark);
    dist.forEach((m, i) => {
      const obj = objs[i];
      if (obj !== undefined) {
        objectiveMarksRaw[obj.objectiveId] = m;
      }
    });
    sectionTotalRaw[key] = sectionMark;
  }

  // Step 2: scale total to 100 across all objectives using their raw marks
  const allObjectiveIds = objectives.map((o) => o.objectiveId);
  const rawMarks = allObjectiveIds.map((id) => objectiveMarksRaw[id] ?? 0);
  const scaledMarks = largestRemainder(rawMarks, 100);

  return objectives.map((obj, i) => ({
    objective: obj,
    marks: Math.max(0, scaledMarks[i] ?? 0),
  }));
}

/**
 * Flatten allocated objectives into 100 cells, padding with unassigned cells.
 */
function buildCells(allocated: AllocatedObjective[]): AllocatedCell[] {
  const cells: AllocatedCell[] = [];

  for (const { objective, marks } of allocated) {
    if (marks <= 0) continue;
    for (let i = 0; i < marks; i++) {
      cells.push({
        objective,
        blockIndex: i,
        blockSize: marks,
        isFirstInBlock: i === 0,
        isLastInBlock: i === marks - 1,
      });
    }
  }

  // Pad to exactly 100 with unassigned grey cells
  while (cells.length < 100) {
    const idx = cells.length % 1; // always 0
    cells.push({
      objective: null,
      blockIndex: idx,
      blockSize: 1,
      isFirstInBlock: true,
      isLastInBlock: true,
    });
  }

  return cells.slice(0, 100);
}

// ---------------------------------------------------------------------------
// Find the weakest high-weight objective (for "Drill weakest marks" CTA)
// ---------------------------------------------------------------------------

function findWeakestObjective(
  allocated: AllocatedObjective[],
): AllocatedObjective | null {
  const needsWork = allocated.filter(
    (a) =>
      a.marks > 0 &&
      (a.objective.band === 'weak' || a.objective.band === 'shaky'),
  );
  if (needsWork.length === 0) return null;
  // Sort by marks descending (highest marks at stake first), then by mastery ascending
  return (
    needsWork.sort((a, b) => {
      if (b.marks !== a.marks) return b.marks - a.marks;
      return a.objective.mastery - b.objective.mastery;
    })[0] ?? null
  );
}

// ---------------------------------------------------------------------------
// Individual grid cell
// ---------------------------------------------------------------------------

interface CellProps {
  cell: AllocatedCell;
  /** Whether this cell belongs to the highlighted "weakest" block */
  isHighlighted: boolean;
  onDrill?: (objectiveId: string) => void;
  reduced: boolean;
  /** 0-based position in the flat grid for row-boundary detection */
  index: number;
}

function GridCell({ cell, isHighlighted, onDrill, reduced }: CellProps) {
  const band: ExamMapObjective['band'] | 'unassigned' =
    cell.objective?.band ?? 'unassigned';
  const color = BAND_COLOR[band];

  // Animation key: when band changes to "solid", trigger the fill-ripple.
  // We use a layout-stable key on the motion.div so framer detects the change.
  const animKey = cell.objective
    ? `${cell.objective.objectiveId}-${band}`
    : 'pad';

  const handleClick = () => {
    if (cell.objective && onDrill) {
      onDrill(cell.objective.objectiveId);
    }
  };

  const baseClasses = cn(
    // Fluid square cells — the grid sizes the columns, so the row never exceeds
    // its container (no horizontal overflow at 320/360px). Overall size is
    // capped by the grid wrapper's max-w on larger screens.
    'aspect-square w-full',
    'rounded-sm transition-opacity duration-fast',
    // Objective-boundary ring
    'ring-1 ring-black/10',
    // Highlighted weakest block
    isHighlighted && 'ring-2 ring-accent ring-inset',
    // Tap affordance for servable cells
    cell.objective && onDrill ? 'cursor-pointer hover:brightness-110 active:brightness-90' : '',
  );

  const cellContent = (
    <motion.div
      key={animKey}
      className={baseClasses}
      style={{ backgroundColor: color }}
      // Fill-ripple animation when a new solid state is reached
      {...(!reduced && band === 'solid'
        ? {
            initial: { scale: 0.75, opacity: 0.6 },
            animate: { scale: 1, opacity: 1 },
            transition: { type: 'spring', stiffness: 260, damping: 24 },
          }
        : {})}
      aria-hidden="true"
    />
  );

  if (!cell.objective) {
    return cellContent;
  }

  const obj = cell.objective;
  const tooltipText = `${obj.title} — ${cell.blockSize} mark${cell.blockSize !== 1 ? 's' : ''} · ${BAND_LABEL[obj.band]} · ${obj.mastery}%`;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* The visual cell is ~31px (below the 44px touch minimum). Rather than
              resize the grid, coarse-pointer devices get a transparent `::before`
              overlay padded 6px on every side (~43px effective tap zone) — a
              pseudo-element counts as part of the button for pointer events, so the
              grid stays visually identical. Fine pointers (desktop) are untouched,
              so per-cell hover/tooltips keep their precision. */}
          <button
            type="button"
            onClick={handleClick}
            className="relative block w-full touch-manipulation rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-bg [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-1.5 [@media(pointer:coarse)]:before:content-['']"
            aria-label={tooltipText}
          >
            {cellContent}
          </button>
        </TooltipTrigger>
        {/* Tooltip only rendered on desktop (pointer:coarse hides it naturally via Radix) */}
        <TooltipContent side="top" className="text-xs">
          {tooltipText}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------------------------------------------------------------------------
// Objective block wrapper — groups cells for a single touch target on mobile
// ---------------------------------------------------------------------------

interface ObjectiveBlockProps {
  allocated: AllocatedObjective;
  cells: AllocatedCell[]; // only the cells belonging to this objective
  isHighlighted: boolean;
  onDrill?: (objectiveId: string) => void;
  reduced: boolean;
  startIndex: number; // flat grid index of first cell (for aria)
}

/**
 * On mobile the entire block is one tap target; on desktop individual cells
 * expose tooltip triggers. We render an invisible overlay button on mobile
 * that covers the block, but since cells flow inside the CSS grid, we handle
 * the single touch handler at the cell level (all cells in a block call
 * onDrill with the same objectiveId).
 *
 * Each cell already handles clicks; this component is a logical grouping
 * wrapper with an accessible group label.
 */
function ObjectiveBlock({
  allocated,
  cells,
  isHighlighted,
  onDrill,
  reduced,
  startIndex,
}: ObjectiveBlockProps) {
  const { objective, marks } = allocated;
  const band = objective.band;
  const label = `${objective.title}: ${marks} mark${marks !== 1 ? 's' : ''}, ${BAND_LABEL[band]}, ${objective.mastery}% mastery`;

  return (
    <React.Fragment>
      {/* Screen-reader group label for the first cell */}
      {cells.map((cell, localIdx) => (
        <GridCell
          key={`${objective.objectiveId}-${localIdx}`}
          cell={cell}
          isHighlighted={isHighlighted}
          onDrill={onDrill}
          reduced={reduced}
          index={startIndex + localIdx}
        />
      ))}
      {/* Hidden accessible label injected once per block */}
      <span className="sr-only">{label}</span>
    </React.Fragment>
  );
}

// ---------------------------------------------------------------------------
// Stats header
// ---------------------------------------------------------------------------

function StatsHeader({
  greenMarks,
  readinessPct,
  paperLabel,
}: {
  greenMarks: number;
  readinessPct: number;
  paperLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      {paperLabel && (
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-text-muted">
          {paperLabel}
        </p>
      )}
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-2xl font-semibold tabular-nums text-text">
          {greenMarks} of 100 marks
        </span>
        <span className="font-mono text-sm text-text-muted">{readinessPct}% ready</span>
      </div>
      <p className="text-[11px] leading-snug text-text-muted">
        Our best prediction from your practice — not a guarantee. Two timed mocks
        confirm it.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Legend
// ---------------------------------------------------------------------------

type LegendBand = 'solid' | 'shaky' | 'weak' | 'untouched';

const LEGEND_ITEMS: { band: LegendBand; label: string; check?: boolean }[] = [
  { band: 'solid', label: 'Solid', check: true },
  { band: 'shaky', label: 'Shaky' },
  { band: 'weak', label: 'Needs work' },
  { band: 'untouched', label: 'Not yet tested' },
];

function Legend() {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:flex sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-1"
      aria-label="Exam map legend"
      role="list"
    >
      {LEGEND_ITEMS.map(({ band, label, check }) => (
        <div
          key={band}
          className="flex items-center gap-1.5"
          role="listitem"
        >
          <span
            className="h-3 w-3 shrink-0 rounded-sm border border-border"
            style={{ backgroundColor: BAND_COLOR[band] }}
            aria-hidden="true"
          />
          <span className="text-xs text-text-muted">
            {check ? `${label} ✓` : label}
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ExamMap — main exported component
// ---------------------------------------------------------------------------

/**
 * ExamMap — Part 5.1 of the spec.
 *
 * Renders a 10×10 grid where each cell = 1 exam mark, colored by mastery band.
 * Allocation: section marks → objectives (largest-remainder), then scaled to
 * exactly 100.  Objective blocks are contiguous; the weakest (highest marks
 * at stake) block is ringed with the accent color.
 *
 * Mobile: cells ~31px, whole-block tap target.
 * Desktop: cells ~44–52px, per-cell tooltip on hover.
 */
export function ExamMap({
  objectives,
  readinessPct,
  sectionWeights,
  onDrill,
  paperLabel,
}: ExamMapProps) {
  const reduced = useReducedMotionSafe();

  // Memoize heavy allocation math
  const allocated = React.useMemo(
    () => allocateCells(objectives, sectionWeights),
    [objectives, sectionWeights],
  );

  // "X of 100 marks" is derived from the SAME allocation the grid paints, so the
  // header number always equals the green cells the learner can literally count
  // (prior bug: a separate fractional sum rounded once could read 58 while 61
  // cells were green). One source of truth = no contradiction on this surface.
  const greenMarks = React.useMemo(
    () =>
      allocated
        .filter((a) => a.objective.band === 'solid')
        .reduce((sum, a) => sum + a.marks, 0),
    [allocated],
  );

  const cells = React.useMemo(() => buildCells(allocated), [allocated]);

  const weakest = React.useMemo(() => findWeakestObjective(allocated), [allocated]);

  const hasNeedsWork = React.useMemo(
    () =>
      allocated.some(
        (a) =>
          a.marks > 0 &&
          (a.objective.band === 'weak' || a.objective.band === 'shaky'),
      ),
    [allocated],
  );

  // Build a map of objectiveId → cell range for block rendering
  // We render cells flat (CSS grid handles layout), but track which objective
  // each cell belongs to for highlighting and accessibility.
  const weakestId = weakest?.objective.objectiveId ?? null;

  // Render cells grouped by objective block for accessibility structure.
  // We build the flat 100-cell array and render each cell in order; the CSS
  // grid wraps them into rows automatically.
  const flatCellElements: React.ReactNode[] = [];

  let cursor = 0;
  for (const alloc of allocated) {
    if (alloc.marks <= 0) continue;

    const blockCells = cells.slice(cursor, cursor + alloc.marks);
    const isHighlighted = alloc.objective.objectiveId === weakestId;

    // Render each cell individually (they each carry their own tooltip + click)
    blockCells.forEach((cell, localIdx) => {
      flatCellElements.push(
        <GridCell
          key={`${alloc.objective.objectiveId}-${localIdx}`}
          cell={cell}
          isHighlighted={isHighlighted}
          onDrill={onDrill}
          reduced={reduced}
          index={cursor + localIdx}
        />,
      );
    });

    // Invisible accessible group label after the last cell of this block
    flatCellElements.push(
      <span key={`sr-${alloc.objective.objectiveId}`} className="sr-only">
        {alloc.objective.title}: {alloc.marks} mark{alloc.marks !== 1 ? 's' : ''},{' '}
        {BAND_LABEL[alloc.objective.band]}, {alloc.objective.mastery}% mastery
      </span>,
    );

    cursor += alloc.marks;
  }

  // Pad remaining cells (unassigned)
  while (cursor < 100) {
    const cell = cells[cursor];
    if (cell) {
      flatCellElements.push(
        <GridCell
          key={`pad-${cursor}`}
          cell={cell}
          isHighlighted={false}
          onDrill={undefined}
          reduced={reduced}
          index={cursor}
        />,
      );
    }
    cursor++;
  }

  return (
    <section
      aria-label={`Exam map${paperLabel ? ` — ${paperLabel}` : ''}: ${greenMarks} of 100 marks predicted`}
      className="flex flex-col gap-4"
    >
      {/* Stats header */}
      <StatsHeader
        greenMarks={greenMarks}
        readinessPct={readinessPct}
        paperLabel={paperLabel}
      />

      {/* The grid */}
      <div
        role="img"
        aria-label={`10 by 10 exam mark grid. ${greenMarks} marks solid, ${readinessPct}% readiness predicted.`}
        className={cn(
          'grid grid-cols-10 gap-0.5',
          // Fixed max-width on mobile so cells stay ~31px; grows on larger screens
          'w-full max-w-[335px] sm:max-w-[484px] md:max-w-[576px]',
        )}
      >
        {flatCellElements}
      </div>

      {/* Legend */}
      <Legend />

      {/* "Drill weakest marks" CTA */}
      {hasNeedsWork && weakest && onDrill && (
        <div className="pt-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDrill(weakest.objective.objectiveId)}
            aria-label={`Drill your weakest marks — start with ${weakest.objective.title} (${weakest.marks} marks, ${BAND_LABEL[weakest.objective.band]})`}
          >
            Drill your weakest marks
          </Button>
        </div>
      )}
    </section>
  );
}
