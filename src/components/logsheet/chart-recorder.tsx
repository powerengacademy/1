'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { cn } from '@/lib/utils';

/**
 * CHART RECORDER — Logsheet's signature instrument (docs/DESIGN_LOGSHEET.md).
 *
 * Boiler rooms still log on circular paper charts: a disc turns once a day or week,
 * a pen on a swinging arm traces the reading, and the time lines are ARCS because
 * the pen swings. Here the disc is the learner's record: angle = time (or question),
 * radius = score. The blue ring is the 65% SOPEEC pass mark. The trace is the
 * learner's own data, in pen red, drawn as it happens.
 *
 * Decorative chrome is aria-hidden; the reading is exposed through `label`.
 */
export interface ChartRecorderProps {
  /** Readings 0–100, oldest first. One point per slot. */
  values: readonly number[];
  /** How many angular slots one turn of the disc holds. */
  slots?: number;
  /** Labels around the rim, one per slot (e.g. days). Optional. */
  slotLabels?: readonly string[];
  passMark?: number;
  /** First slot the values start at (days before the first reading stay blank). */
  startSlot?: number;
  /** The reading's range, drawn as a shaded band around the disc. */
  band?: readonly [number, number] | null;
  size?: number;
  tone?: 'paper' | 'night';
  /** Accessible description of what the trace shows. */
  label: string;
  className?: string;
  /** Show the pen arm swinging to the latest reading. */
  showPen?: boolean;
}

const TAU = Math.PI * 2;

export function ChartRecorder({
  values,
  slots = 12,
  slotLabels,
  passMark = 65,
  startSlot = 0,
  band = null,
  size = 360,
  tone = 'paper',
  label,
  className,
  showPen = true,
}: ChartRecorderProps) {
  const reduced = useReducedMotionSafe();
  const c = size / 2;
  const R = size * 0.46; // chart edge
  const r0 = size * 0.11; // hub
  const night = tone === 'night';

  const ink = night ? 'rgb(var(--ls-dim))' : 'rgb(var(--ls-ink))';
  const faint = night ? 'rgb(var(--ls-night-rule))' : 'rgb(var(--ls-rule))';
  const pen = 'rgb(var(--ls-pen))';
  const blue = night ? 'rgb(120 160 255)' : 'rgb(var(--ls-blue))';

  const rFor = (v: number) => r0 + ((R - r0) * Math.max(0, Math.min(100, v))) / 100;
  const angleFor = (i: number) => -Math.PI / 2 + (i / slots) * TAU;
  const pt = (i: number, v: number) => {
    const a = angleFor(i);
    const r = rFor(v);
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
  };

  // Time arcs: each spoke is an arc from hub to rim, bowed like a pen swing.
  const arcR = R * 1.05;
  const spokes = Array.from({ length: slots }, (_, i) => {
    const a = angleFor(i);
    const a2 = a + 0.42; // rim end leads the hub end
    const p1 = { x: c + r0 * Math.cos(a), y: c + r0 * Math.sin(a) };
    const p2 = { x: c + R * Math.cos(a2), y: c + R * Math.sin(a2) };
    return `M${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A${arcR} ${arcR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  });

  const rings = [20, 40, 60, 80, 100];
  const points = values.slice(0, Math.max(0, slots - startSlot)).map((v, i) => pt(i + startSlot, v));
  const last = points[points.length - 1];

  // Pen pivot sits outside the disc at 1 o'clock, like a real recorder's arm.
  const pivot = { x: c + R * 1.02, y: c - R * 0.96 };

  return (
    <figure className={cn('relative m-0', className)} style={{ width: size, maxWidth: '100%' }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        role="img"
        aria-label={label}
        className="block h-auto"
      >
        {/* Paper disc */}
        <circle
          cx={c}
          cy={c}
          r={R + size * 0.025}
          fill={night ? 'rgb(var(--ls-night-2))' : 'rgb(var(--ls-paper))'}
          stroke={ink}
          strokeWidth={1.25}
        />
        <g aria-hidden="true">
          {rings.map((v) => (
            <circle key={v} cx={c} cy={c} r={rFor(v)} fill="none" stroke={faint} strokeWidth={v === 100 ? 1 : 0.75} />
          ))}
          {spokes.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={faint} strokeWidth={0.75} />
          ))}
          {band && band[1] > band[0] && (
            <path
              d={`M ${c} ${c - rFor(band[1])} a ${rFor(band[1])} ${rFor(band[1])} 0 1 0 0.01 0 Z M ${c} ${c - rFor(band[0])} a ${rFor(band[0])} ${rFor(band[0])} 0 1 1 -0.01 0 Z`}
              fill="rgb(var(--ls-mark))"
              fillOpacity={night ? 0.14 : 0.35}
              fillRule="evenodd"
            />
          )}
          {/* Pass mark */}
          <circle
            cx={c}
            cy={c}
            r={rFor(passMark)}
            fill="none"
            stroke={blue}
            strokeWidth={1.25}
            strokeDasharray="5 4"
          />
          <text
            x={c + 4}
            y={c - rFor(passMark) - 4}
            fill={blue}
            fontSize={size * 0.028}
            style={{ fontFamily: 'var(--font-ls-mono)' }}
          >
            PASS {passMark}
          </text>
          {/* Ring scale */}
          {[20, 40, 60, 80].map((v) => (
            <text
              key={v}
              x={c + 3}
              y={c + rFor(v) - 3}
              fill={night ? 'rgb(var(--ls-dim))' : 'rgb(var(--ls-graphite))'}
              fontSize={size * 0.024}
              style={{ fontFamily: 'var(--font-ls-mono)' }}
            >
              {v}
            </text>
          ))}
          {/* Rim labels */}
          {slotLabels?.map((t, i) => {
            const a = angleFor(i) + 0.21;
            const rr = R + size * 0.0;
            const x = c + (rr - size * 0.035) * Math.cos(a);
            const y = c + (rr - size * 0.035) * Math.sin(a);
            return (
              <text
                key={i}
                x={x}
                y={y}
                fill={night ? 'rgb(var(--ls-dim))' : 'rgb(var(--ls-graphite))'}
                fontSize={size * 0.026}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{ fontFamily: 'var(--font-ls)', fontVariationSettings: "'wdth' 125", fontWeight: 700 }}
              >
                {t}
              </text>
            );
          })}
          {/* Hub */}
          <circle cx={c} cy={c} r={r0 * 0.55} fill={night ? 'rgb(var(--ls-night))' : 'rgb(var(--ls-sheet))'} stroke={ink} strokeWidth={1} />
          <circle cx={c} cy={c} r={size * 0.012} fill={ink} />
        </g>

        {/* The trace: each segment inks itself in as it arrives. */}
        <g aria-hidden="true" fill="none" stroke={pen} strokeWidth={size * 0.007} strokeLinecap="round" strokeLinejoin="round">
          {points.slice(1).map((p, i) => {
            const a = points[i]!;
            return (
              <motion.line
                key={`seg-${i}`}
                x1={a.x}
                y1={a.y}
                x2={p.x}
                y2={p.y}
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.55, ease: [0.6, 0, 0.2, 1] }}
              />
            );
          })}
          {points.map((p, i) => (
            <motion.circle
              key={`dot-${i}`}
              cx={p.x}
              cy={p.y}
              r={size * 0.009}
              fill={pen}
              stroke="none"
              initial={reduced ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.25, delay: reduced ? 0 : 0.45 }}
            />
          ))}
        </g>

        {/* Pen arm swings to the newest reading. */}
        {showPen && last && (
          <g aria-hidden="true">
            <motion.line
              x1={pivot.x}
              y1={pivot.y}
              stroke={ink}
              strokeWidth={size * 0.005}
              initial={false}
              animate={{ x2: last.x, y2: last.y }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 18 }}
            />
            <circle cx={pivot.x} cy={pivot.y} r={size * 0.018} fill={ink} />
            <motion.circle
              r={size * 0.014}
              fill={pen}
              stroke={night ? 'rgb(var(--ls-night))' : 'rgb(var(--ls-paper))'}
              strokeWidth={2}
              initial={false}
              animate={{ cx: last.x, cy: last.y }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 18 }}
            />
          </g>
        )}
      </svg>
    </figure>
  );
}
