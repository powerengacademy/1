'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * The exam mark today, drawn so it reads at a glance on any width:
 *  1. RANGE SCALE — a straight 0–100 track: the ceiling (highlighter band, mark → if the
 *     rest goes the same), the mark (pen tick), the pass line (blue, dashed). Laid out in
 *     percentages, so it never distorts or clips on a phone.
 *  2. LAST 7 DAYS — one line, one value per day, pass line for reference, the
 *     newest point labelled, any day's value on hover/focus.
 * Night tone (sits on the dark reading panel). Text wears text inks, not series colour.
 */
export function RangeScale({
  point,
  low,
  high,
  passMark,
}: {
  point: number | null;
  low: number | null;
  high: number | null;
  passMark: number;
}) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;
  const measured = point !== null && low !== null && high !== null;

  return (
    <div>
      <div className="relative h-14" aria-hidden="true">
        {/* track */}
        <div className="absolute inset-x-0 top-6 h-2 bg-[rgb(var(--ls-night-rule))]" />
        {/* mark → ceiling */}
        {measured && (
          <div
            className="absolute top-[18px] h-4 bg-ls-mark/35"
            style={{ left: pct(low!), width: `calc(${pct(high!)} - ${pct(low!)})` }}
          />
        )}
        {/* pass line */}
        <div
          className="absolute bottom-0 top-3 border-l-[1.5px] border-dashed border-[rgb(120_160_255)]"
          style={{ left: pct(passMark) }}
        />
        <span
          className="readout absolute -top-1 -translate-x-1/2 whitespace-nowrap text-[11px] text-[rgb(140_175_255)]"
          style={{ left: pct(passMark) }}
        >
          PASS {passMark}
        </span>
        {/* the mark */}
        {measured && (
          <div
            className="absolute top-3 h-8 w-[3px] -translate-x-1/2 bg-ls-pen ring-2 ring-[rgb(var(--ls-night))]"
            style={{ left: pct(point!) }}
          />
        )}
      </div>
      <div className="readout relative mt-1 h-4 text-[11px] text-ls-dim" aria-hidden="true">
        {[0, 20, 40, 60, 80, 100].map((v) => (
          <span
            key={v}
            className={cn(
              'absolute',
              v === 0 ? 'left-0' : v === 100 ? 'right-0' : '-translate-x-1/2',
            )}
            style={v === 0 || v === 100 ? undefined : { left: `${v}%` }}
          >
            {v}
          </span>
        ))}
      </div>
      {measured && (
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ls-dim">
          <span className="flex items-center gap-2">
            <span aria-hidden className="inline-block h-3 w-[3px] bg-ls-pen" /> your mark
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden className="inline-block h-3 w-5 bg-ls-mark/35" /> if the rest goes the same
          </span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-3 border-l-[1.5px] border-dashed border-[rgb(120_160_255)]"
            />{' '}
            pass mark
          </span>
        </p>
      )}
    </div>
  );
}

export function ReadingTrend({
  trace,
  passMark,
}: {
  trace: readonly { label: string; point: number | null }[];
  passMark: number;
}) {
  const [hover, setHover] = React.useState<number | null>(null);
  const known = trace.filter((d) => d.point !== null);
  if (known.length < 2) {
    return (
      <p className="border-t border-[rgb(var(--ls-night-rule))] pt-4 text-[13px] text-ls-dim">
        Your day-by-day line appears once you have readings on two different days.
      </p>
    );
  }

  const W = 300;
  const H = 96;
  const padX = 10;
  const padY = 8;
  const x = (i: number) => padX + (i / (trace.length - 1)) * (W - padX * 2);
  const y = (v: number) => padY + (1 - v / 100) * (H - padY * 2);

  // Connect consecutive days that have a reading.
  const segs: string[] = [];
  let cur = '';
  trace.forEach((d, i) => {
    if (d.point === null) {
      if (cur) segs.push(cur);
      cur = '';
      return;
    }
    cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.point).toFixed(1)} `;
  });
  if (cur) segs.push(cur);

  const lastIdx = trace.map((d) => d.point !== null).lastIndexOf(true);
  const shown = hover ?? lastIdx;
  const shownPoint = trace[shown]?.point ?? null;

  return (
    <figure className="m-0 border-t border-[rgb(var(--ls-night-rule))] pt-4">
      <figcaption className="flex items-baseline justify-between">
        <span className="plate text-[11px] text-ls-dim">Last 7 days</span>
        <span className="readout text-[12px] text-ls-paper" aria-live="polite">
          {shownPoint !== null
            ? `${trace[shown]!.label}: ${shownPoint}`
            : `${trace[shown]?.label ?? ''}: no reading`}
        </span>
      </figcaption>
      <div className="relative mt-2" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full"
          role="img"
          aria-label={trendLabel(trace)}
        >
          {[0, 50, 100].map((v) => (
            <line
              key={v}
              x1={padX}
              x2={W - padX}
              y1={y(v)}
              y2={y(v)}
              stroke="rgb(var(--ls-night-rule))"
              strokeWidth={1}
            />
          ))}
          <line
            x1={padX}
            x2={W - padX}
            y1={y(passMark)}
            y2={y(passMark)}
            stroke="rgb(120 160 255)"
            strokeWidth={1.25}
            strokeDasharray="4 4"
          />
          {segs.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="rgb(var(--ls-pen))"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {trace.map((d, i) =>
            d.point === null ? null : (
              <circle
                key={i}
                cx={x(i)}
                cy={y(d.point)}
                r={i === shown ? 5 : 3.5}
                fill="rgb(var(--ls-pen))"
                stroke="rgb(var(--ls-night))"
                strokeWidth={2}
              />
            ),
          )}
          {/* Hit targets wider than the marks: one column per day. */}
          {trace.map((d, i) => (
            <rect
              key={`hit-${i}`}
              x={x(i) - (W - padX * 2) / (trace.length - 1) / 2}
              y={0}
              width={(W - padX * 2) / (trace.length - 1)}
              height={H}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onTouchStart={() => setHover(i)}
            />
          ))}
        </svg>
        <div
          className="readout mt-1 flex justify-between px-[3%] text-[11px] text-ls-dim"
          aria-hidden="true"
        >
          {trace.map((d, i) => (
            <span key={i} className={cn(i === shown && 'text-ls-paper')}>
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

function trendLabel(trace: readonly { label: string; point: number | null }[]): string {
  return `Exam mark over the last 7 days: ${trace
    .map((d) => `${d.label} ${d.point ?? 'no reading'}`)
    .join(', ')}.`;
}
