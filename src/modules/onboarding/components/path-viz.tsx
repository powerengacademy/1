'use client';

import * as React from 'react';
import { motion, useInView } from 'framer-motion';
import type { RevealMilestone } from '../reveal-data';
import { useReducedMotionSafe } from './motion';

/**
 * PathViz — THE PEAK animation. An SVG route that DRAWS ITSELF from the learner's
 * starting point up to the ticket, with milestone markers (chapters, chapter
 * exams, mocks, exam-ready) popping onto the line in sequence as the stroke
 * passes them. Honors prefers-reduced-motion (renders the finished path + all
 * markers with no animation). Vertical layout reads well on mobile (thumb-first).
 */

const KIND_META: Record<RevealMilestone['kind'], { glyph: string; color: string; ring: string }> = {
  chapter: { glyph: '•', color: 'var(--color-text-secondary)', ring: 'var(--color-border)' },
  chapter_exam: { glyph: '✎', color: 'var(--color-accent)', ring: 'var(--color-border-accent)' },
  mock: { glyph: '◷', color: 'var(--color-accent)', ring: 'var(--color-border-accent)' },
  ready: { glyph: '★', color: 'var(--gauge-good)', ring: 'var(--color-success-border)' },
};

export function PathViz({ milestones }: { milestones: RevealMilestone[] }) {
  const reduced = useReducedMotionSafe();
  // The draw is THE peak moment — don't spend it off-screen. On mobile the
  // route sits below the first-reading block, so hold the initial state until
  // the viz actually scrolls into view (once), then draw. Reduced motion still
  // renders the finished path immediately.
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const play = reduced || inView;
  const n = Math.max(milestones.length, 2);

  // Layout geometry: a gently meandering vertical spine.
  const ROW = 64;
  const top = 28;
  const height = top * 2 + (n - 1) * ROW;
  const width = 320;
  const xAt = (i: number): number => {
    // Subtle S-curve so the line feels like a route, not a list.
    const phase = Math.sin((i / Math.max(1, n - 1)) * Math.PI * 1.5);
    return 70 + phase * 26;
  };
  const yAt = (i: number): number => top + i * ROW;

  const points = milestones.map((_, i) => ({ x: xAt(i), y: yAt(i) }));
  const d = points
    .map((p, i) =>
      i === 0
        ? `M ${p.x} ${p.y}`
        : `Q ${points[i - 1]!.x} ${(points[i - 1]!.y + p.y) / 2} ${p.x} ${p.y}`,
    )
    .join(' ');

  const totalDuration = 1.6;

  return (
    <div ref={ref} className="relative w-full overflow-visible" aria-hidden="true">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        className="overflow-visible"
        preserveAspectRatio="xMidYMin meet"
      >
        {/* track (faint) */}
        <path
          d={d}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth={3}
          strokeLinecap="round"
        />
        {/* drawn route */}
        <motion.path
          d={d}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={3}
          strokeLinecap="round"
          initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
          animate={play ? { pathLength: 1 } : { pathLength: 0 }}
          transition={
            reduced ? { duration: 0 } : { duration: totalDuration, ease: [0.4, 0, 0.2, 1] }
          }
        />
        {points.map((p, i) => {
          const meta = KIND_META[milestones[i]!.kind];
          const delay = reduced ? 0 : (i / Math.max(1, n - 1)) * totalDuration;
          const isReady = milestones[i]!.kind === 'ready';
          return (
            <motion.g
              key={milestones[i]!.id}
              initial={reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
              animate={play ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
              transition={
                reduced ? { duration: 0 } : { delay, type: 'spring', stiffness: 260, damping: 18 }
              }
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isReady ? 13 : 10}
                fill="var(--color-surface-1)"
                stroke={meta.ring}
                strokeWidth={2}
              />
              <text
                x={p.x}
                y={p.y + 4}
                fontSize={isReady ? 14 : 11}
                textAnchor="middle"
                fill={meta.color}
                fontFamily="var(--font-mono)"
              >
                {meta.glyph}
              </text>
              <text
                x={p.x + (isReady ? 22 : 18)}
                y={p.y + 4}
                fontSize={13}
                fill={isReady ? 'var(--gauge-good)' : 'var(--color-text)'}
                fontFamily="var(--font-inter)"
                fontWeight={isReady ? 700 : 500}
              >
                {milestones[i]!.title}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
