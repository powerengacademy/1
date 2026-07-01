'use client';

import { useMemo, useId } from 'react';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

// ─── Public types ────────────────────────────────────────────────────────────

export interface ReadinessSnapshot {
  date: string; // YYYY-MM-DD
  score: number; // 0-100 readiness
}

export interface ReadinessTrajectoryProps {
  snapshots: ReadinessSnapshot[];
  /** Current readiness score. */
  currentScore: number;
  /** Exam date if set (YYYY-MM-DD). */
  examDate?: string | null;
  /** Today's date (YYYY-MM-DD). */
  today: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PASS_LINE = 65;
const Y_MIN = 0;
const Y_MAX = 100;
const CHART_PADDING = { top: 12, right: 52, bottom: 20, left: 8 };

// ─── Date helpers ────────────────────────────────────────────────────────────

/** Parse a YYYY-MM-DD string as a local date (midnight), avoiding UTC off-by-one. */
function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(year, month - 1, day);
}

/** Format a date as "MMM D" (e.g. "Jan 5"). */
function formatShortDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}

/** Returns number of whole days between two YYYY-MM-DD strings. */
function daysBetween(a: string, b: string): number {
  return Math.round(
    (parseLocalDate(b).getTime() - parseLocalDate(a).getTime()) / 86_400_000
  );
}

/** Add `n` days to a YYYY-MM-DD string; returns a new YYYY-MM-DD string. */
function addDays(dateStr: string, n: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ─── Geometry helpers ────────────────────────────────────────────────────────

interface ChartDimensions {
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
}

function toSvgX(
  dateStr: string,
  minDate: string,
  maxDate: string,
  dims: ChartDimensions
): number {
  const totalDays = daysBetween(minDate, maxDate);
  if (totalDays === 0) return CHART_PADDING.left;
  const elapsed = daysBetween(minDate, dateStr);
  return CHART_PADDING.left + (elapsed / totalDays) * dims.innerWidth;
}

function toSvgY(score: number, dims: ChartDimensions): number {
  const ratio = (score - Y_MIN) / (Y_MAX - Y_MIN);
  return CHART_PADDING.top + dims.innerHeight * (1 - ratio);
}

function buildPolylinePoints(
  snapshots: ReadinessSnapshot[],
  minDate: string,
  maxDate: string,
  dims: ChartDimensions
): string {
  return snapshots
    .map((s) => `${toSvgX(s.date, minDate, maxDate, dims)},${toSvgY(s.score, dims)}`)
    .join(' ');
}

// ─── Projection logic ────────────────────────────────────────────────────────

interface Projection {
  /** The projected date (YYYY-MM-DD) when the pass line is reached. */
  crossDate: string;
  /** Last snapshot score — the projection line starts here. */
  lastScore: number;
  /** Score at the projection end-point (capped at 100). */
  endScore: number;
  /** End date of the projection line (exam date or pass-cross date). */
  endDate: string;
}

/**
 * Returns a credible projection when:
 * - There are ≥3 snapshots
 * - The linear slope (score/day) is positive
 * - The slope is not implausibly noisy (R² > 0.3)
 * Otherwise returns null.
 */
function computeProjection(
  snapshots: ReadinessSnapshot[],
  today: string,
  examDate: string | null | undefined
): Projection | null {
  if (snapshots.length < 3) return null;

  const firstSnap = snapshots[0];
  if (!firstSnap) return null;
  const earliest = firstSnap.date;
  const xs = snapshots.map((s) => daysBetween(earliest, s.date));
  const ys = snapshots.map((s) => s.score);

  // Simple ordinary-least-squares
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let ssXX = 0;
  let ssXY = 0;
  let ssYY = 0;
  for (let i = 0; i < n; i++) {
    const xi = xs[i] ?? 0;
    const yi = ys[i] ?? 0;
    const dx = xi - meanX;
    const dy = yi - meanY;
    ssXX += dx * dx;
    ssXY += dx * dy;
    ssYY += dy * dy;
  }

  if (ssXX === 0) return null;
  const slope = ssXY / ssXX; // score per day
  if (slope <= 0) return null;

  // R² check — suppress noisy projections
  const r = ssYY === 0 ? 0 : (ssXY * ssXY) / (ssXX * ssYY);
  if (r < 0.3) return null;

  const lastSnapshot = snapshots[snapshots.length - 1];
  if (!lastSnapshot) return null;
  const lastScore = lastSnapshot.score;
  const lastDaysSinceEarliest = daysBetween(earliest, today);
  const interceptAtToday = meanY + slope * (lastDaysSinceEarliest - meanX);

  if (interceptAtToday >= PASS_LINE) {
    // Already past the pass line — no forward projection needed
    return null;
  }

  const daysToPassLine = (PASS_LINE - interceptAtToday) / slope;
  const crossDate = addDays(today, Math.ceil(daysToPassLine));

  // Determine endpoint: whichever comes first — pass line or exam date
  let endDate: string;
  let endScore: number;
  if (
    examDate &&
    daysBetween(today, examDate) > 0 &&
    daysBetween(today, examDate) <= daysToPassLine
  ) {
    // Exam comes before the projection crosses 65
    endDate = examDate;
    endScore = Math.min(100, interceptAtToday + slope * daysBetween(today, examDate));
  } else {
    endDate = crossDate;
    endScore = PASS_LINE;
  }

  return { crossDate, lastScore, endScore, endDate };
}

// ─── Path-draw animation ─────────────────────────────────────────────────────

/**
 * Returns an SVG `stroke-dasharray` / `stroke-dashoffset` CSS string pair that,
 * when the dashoffset animates to 0, draws the path from left to right.
 * We approximate total path length from the bounding box width (good enough for
 * a nearly-monotone line; avoids a DOM measureElement call on the server).
 */
function pathDrawStyle(length: number, reduced: boolean): React.CSSProperties {
  if (reduced) return {};
  return {
    strokeDasharray: length,
    strokeDashoffset: length,
    animation: `readiness-draw 0.9s cubic-bezier(0.4,0,0.2,1) forwards`,
  };
}

// ─── Sub-components ──────────────────────────────────────────────────────────

interface WeekLabelsProps {
  minDate: string;
  maxDate: string;
  dims: ChartDimensions;
}

function WeekLabels({ minDate, maxDate, dims }: WeekLabelsProps) {
  const totalDays = daysBetween(minDate, maxDate);
  if (totalDays <= 0) return null;

  // Walk forward from minDate in 7-day steps
  const labels: { date: string; x: number }[] = [];
  let d = minDate;
  while (daysBetween(d, maxDate) >= 0) {
    const x = toSvgX(d, minDate, maxDate, dims);
    labels.push({ date: d, x });
    d = addDays(d, 7);
  }

  return (
    <>
      {labels.map(({ date, x }) => (
        <text
          key={date}
          x={x}
          y={dims.height - 2}
          textAnchor="middle"
          fontSize={9}
          fontFamily="'Space Mono', monospace"
          fill="var(--color-text-muted, #6b7280)"
        >
          {formatShortDate(date)}
        </text>
      ))}
    </>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function ReadinessTrajectory({
  snapshots,
  currentScore,
  examDate,
  today,
}: ReadinessTrajectoryProps) {
  const reducedMotion = useReducedMotionSafe();
  const chartId = useId();

  // ── Derived geometry ─────────────────────────────────────────────────────

  // We render at a fixed logical width; SVG viewBox will scale to 100%.
  const SVG_WIDTH = 500;
  const SVG_HEIGHT_MOBILE = 160;
  const SVG_HEIGHT_DESKTOP = 200;

  const dimsMobile: ChartDimensions = {
    width: SVG_WIDTH,
    height: SVG_HEIGHT_MOBILE,
    innerWidth: SVG_WIDTH - CHART_PADDING.left - CHART_PADDING.right,
    innerHeight: SVG_HEIGHT_MOBILE - CHART_PADDING.top - CHART_PADDING.bottom,
  };

  const dimsDesktop: ChartDimensions = {
    width: SVG_WIDTH,
    height: SVG_HEIGHT_DESKTOP,
    innerWidth: SVG_WIDTH - CHART_PADDING.left - CHART_PADDING.right,
    innerHeight: SVG_HEIGHT_DESKTOP - CHART_PADDING.top - CHART_PADDING.bottom,
  };

  // ── Data preparation ─────────────────────────────────────────────────────

  const hasChart = snapshots.length >= 2;

  const sortedSnapshots = useMemo(
    () => [...snapshots].sort((a, b) => a.date.localeCompare(b.date)),
    [snapshots]
  );

  const projection = useMemo(
    () => (hasChart ? computeProjection(sortedSnapshots, today, examDate) : null),
    [hasChart, sortedSnapshots, today, examDate]
  );

  // Date range: extend forward to include exam date or projection end
  const dateRange = useMemo(() => {
    if (!hasChart) return { minDate: today, maxDate: today };

    const allDates = [
      ...sortedSnapshots.map((s) => s.date),
      today,
    ];
    if (examDate && daysBetween(today, examDate) > 0) {
      allDates.push(examDate);
    }
    if (projection) {
      allDates.push(projection.endDate);
    }

    // Sort lexicographically (YYYY-MM-DD sorts correctly)
    allDates.sort();
    return {
      minDate: allDates[0] ?? today,
      maxDate: allDates[allDates.length - 1] ?? today,
    };
  }, [hasChart, sortedSnapshots, today, examDate, projection]);

  // ── Approximate polyline length for path-draw animation ──────────────────

  const approxLineLength = useMemo(() => {
    if (!hasChart) return 0;
    // Good approximation for a nearly-monotone rising line
    return dimsMobile.innerWidth * 1.1;
  }, [hasChart, dimsMobile.innerWidth]);

  // ── Empty state ───────────────────────────────────────────────────────────

  if (!hasChart) {
    return (
      <div className="w-full">
        <p
          className="text-[11px] font-medium text-[var(--color-text-muted,#6b7280)] text-center py-8"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Your climb starts charting after your first few sessions.
        </p>
      </div>
    );
  }

  // ── Render SVG chart ──────────────────────────────────────────────────────

  const { minDate, maxDate } = dateRange;

  /**
   * Build everything that depends on chart dimensions, parameterised so we can
   * render two identical SVGs with different heights (mobile / desktop).
   */
  function renderChart(dims: ChartDimensions, className: string) {
    const passY = toSvgY(PASS_LINE, dims);
    const polylinePoints = buildPolylinePoints(sortedSnapshots, minDate, maxDate, dims);

    // Exam date line
    const examLineX =
      examDate && daysBetween(today, examDate) > 0
        ? toSvgX(examDate, minDate, maxDate, dims)
        : null;

    // Today dot
    const todaySnap = sortedSnapshots.find((s) => s.date === today);
    const todayScore = todaySnap?.score ?? currentScore;
    const todayX = toSvgX(today, minDate, maxDate, dims);
    const todayY = toSvgY(todayScore, dims);

    // Projection line
    let projectionPoints: string | null = null;
    if (projection) {
      const projStartX = toSvgX(today, minDate, maxDate, dims);
      const projStartY = toSvgY(projection.lastScore, dims);
      const projEndX = toSvgX(projection.endDate, minDate, maxDate, dims);
      const projEndY = toSvgY(projection.endScore, dims);
      projectionPoints = `${projStartX},${projStartY} ${projEndX},${projEndY}`;
    }

    const clipId = `clip-${chartId}-${dims.height}`;

    return (
      <svg
        className={className}
        viewBox={`0 0 ${dims.width} ${dims.height}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        style={{ overflow: 'hidden', display: 'block', width: '100%' }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect
              x={CHART_PADDING.left}
              y={CHART_PADDING.top}
              width={dims.innerWidth}
              height={dims.innerHeight}
            />
          </clipPath>
        </defs>

        {/* ── Pass line ── */}
        <line
          x1={CHART_PADDING.left}
          y1={passY}
          x2={CHART_PADDING.left + dims.innerWidth}
          y2={passY}
          stroke="var(--color-accent-bright, #f97316)"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
        {/* PASS label — right edge */}
        <text
          x={CHART_PADDING.left + dims.innerWidth + 4}
          y={passY + 4}
          fontSize={10}
          fontFamily="'Space Mono', monospace"
          fill="var(--color-accent-bright, #f97316)"
        >
          PASS
        </text>

        {/* ── Exam date vertical line (if applicable) ── */}
        {examLineX !== null && examDate && (
          <>
            <line
              x1={examLineX}
              y1={CHART_PADDING.top}
              x2={examLineX}
              y2={CHART_PADDING.top + dims.innerHeight}
              stroke="var(--color-border, #e4e0d7)"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            {/* Label — positioned below the line, 10px mono, rotated */}
            <text
              x={examLineX}
              y={CHART_PADDING.top + dims.innerHeight + 14}
              fontSize={10}
              fontFamily="'Space Mono', monospace"
              fill="var(--color-text-muted, #6b7280)"
              textAnchor="middle"
            >
              Exam · {formatShortDate(examDate)}
            </text>
          </>
        )}

        {/* ── Projection dotted line ── */}
        {projectionPoints && (
          <polyline
            points={projectionPoints}
            fill="none"
            stroke="var(--color-accent, #c2410c)"
            strokeWidth={1.5}
            strokeDasharray="3 4"
            strokeOpacity={0.5}
            clipPath={`url(#${clipId})`}
          />
        )}

        {/* ── Readiness line ── */}
        <polyline
          points={polylinePoints}
          fill="none"
          stroke="var(--color-accent, #c2410c)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          clipPath={`url(#${clipId})`}
          style={pathDrawStyle(approxLineLength, reducedMotion)}
        />

        {/* ── Today marker ── */}
        <circle
          cx={todayX}
          cy={todayY}
          r={4}
          fill="var(--color-accent, #c2410c)"
          stroke="var(--color-surface-1, #ffffff)"
          strokeWidth={1.5}
        />
      </svg>
    );
  }

  // ── Projection caption ────────────────────────────────────────────────────

  const projectionCaption =
    projection !== null ? (
      <p
        className="mt-1 text-[11px] font-medium text-[var(--color-text-muted,#6b7280)]"
        style={{ fontFamily: 'Inter, sans-serif' }}
      >
        At this pace you cross the pass line around{' '}
        <span style={{ fontFamily: "'Space Mono', monospace" }}>
          {formatShortDate(projection.crossDate)}
        </span>
        .
      </p>
    ) : null;

  // ── Accessible summary ────────────────────────────────────────────────────

  const ariaLabel = `Readiness trajectory chart. Current readiness: ${currentScore}%.${
    projection
      ? ` At this pace you cross the pass line around ${formatShortDate(projection.crossDate)}.`
      : ''
  }`;

  return (
    <>
      {/* Inject the path-draw keyframe once */}
      {!reducedMotion && (
        <style>{`
          @keyframes readiness-draw {
            to { stroke-dashoffset: 0; }
          }
        `}</style>
      )}

      <div
        className="w-full overflow-hidden"
        role="img"
        aria-label={ariaLabel}
      >
        {/* Mobile chart — hidden on desktop */}
        <div className="block lg:hidden">
          {renderChart(dimsMobile, '')}
        </div>

        {/* Desktop chart — hidden on mobile */}
        <div className="hidden lg:block">
          {renderChart(dimsDesktop, '')}
        </div>

        {/* Desktop also shows week labels; mobile omits them */}
        <div className="hidden lg:block -mt-1" aria-hidden="true">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} 16`}
            preserveAspectRatio="xMidYMid meet"
            style={{ overflow: 'hidden', display: 'block', width: '100%' }}
          >
            <WeekLabels
              minDate={minDate}
              maxDate={maxDate}
              dims={dimsDesktop}
            />
          </svg>
        </div>

        {projectionCaption}

        {/* Honest caption — always present */}
        <p
          className="mt-1 text-[11px] font-medium text-[var(--color-text-muted,#6b7280)]"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          Our prediction from your practice — not a promise.
        </p>
      </div>
    </>
  );
}
