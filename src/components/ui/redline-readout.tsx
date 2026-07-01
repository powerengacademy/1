'use client';

import * as React from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { useCountUp } from '@/lib/motion/use-count-up';

/**
 * RedlineReadout — the CALIBRATED signature: a LINEAR machined tick-scale with a
 * spring-driven needle. Replaces the circular gauge on marketing surfaces (the
 * blueprint verdict: circular skeuomorphism is unwinnable at "machined" fidelity
 * in SVG; a linear scale carries the same instrument story with zero brass risk).
 *
 * One component, four consumers:
 *  - Marketing showcase (value + green BOOK-YOUR-SITTING zone + bad-day toggle)
 *  - Funnel progress (majorTicks=7, needle sweeping step by step)
 *  - UNMEASURED state ("—— UNMEASURED") until a real placement earns a number
 *  - The degenerate case: at width→content the baseline IS the redline-under-
 *    "free" motif (the brand's underline promoted to component).
 *
 * Honesty contract: role="meter" with full aria values; UNMEASURED renders a
 * literal dash readout, never a fake zero. Reduced-motion renders final state.
 */
export interface RedlineReadoutProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 0-100, or null → UNMEASURED (dash readout, parked needle, no zone glow). */
  value: number | null;
  /** Mono label under the numeral, e.g. "READINESS · 4TH CLASS · SAMPLE". */
  label?: string;
  /** Accessible name for the meter (falls back to label). */
  ariaLabel?: string;
  /** Green zone band, e.g. { from: 80, to: 100, label: 'BOOK YOUR SITTING' }. */
  zone?: { from: number; to: number; label?: string };
  /** Optional red tick (e.g. 65 — "THE LINE"). */
  redlineAt?: number;
  redlineLabel?: string;
  /** Show the big mono numeral readout (default true). */
  showValue?: boolean;
  /** Major tick count override (default: 0/25/50/75/100). Use 7 for funnel steps. */
  animate?: boolean;
}

export function RedlineReadout({
  value,
  label,
  ariaLabel,
  zone,
  redlineAt,
  redlineLabel,
  showValue = true,
  animate = true,
  className,
  ...rest
}: RedlineReadoutProps) {
  const reduced = useReducedMotionSafe();
  const animated = animate && !reduced && value !== null;
  const measured = value !== null;
  const pct = measured ? Math.max(0, Math.min(100, value)) : 0;

  // Fixed internal coordinate system; scales via viewBox (crisp at any DPI).
  const W = 400;
  const H = 64;
  const baseY = 40;
  const x = (v: number) => 8 + (v / 100) * (W - 16);

  const springVal = useSpring(0, { stiffness: 110, damping: 18 });
  React.useEffect(() => {
    springVal.set(animated ? pct : pct);
  }, [pct, animated, springVal]);
  const needleX = useTransform(springVal, (v) => x(Math.max(0, Math.min(100, v))));
  const staticX = x(pct);
  const display = useCountUp(measured ? pct : 0, 600);

  const valuetext = measured
    ? `${Math.round(pct)}${label ? ` — ${label}` : ''}`
    : 'unmeasured — take the placement to earn a number';

  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={measured ? Math.round(pct) : undefined}
      aria-valuetext={valuetext}
      aria-label={ariaLabel ?? label ?? 'Readout'}
      className={cn('flex w-full flex-col gap-1.5', className)}
      {...rest}
    >
      {showValue && (
        <div className="flex items-baseline gap-3">
          <span
            className="font-mono text-[34px] font-bold leading-none tracking-tight text-text"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {measured ? (animated ? display : Math.round(pct)) : '——'}
          </span>
          {label && (
            <span className="font-mono text-[11px] uppercase tracking-label text-text-muted">
              {measured ? label : 'UNMEASURED'}
            </span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        aria-hidden="true"
        style={{ display: 'block' }}
      >
        {/* Zone band — etched under the baseline, verified-true green. */}
        {zone && (
          <>
            <line
              x1={x(zone.from)}
              y1={baseY}
              x2={x(zone.to)}
              y2={baseY}
              stroke="var(--emerald)"
              strokeWidth={4}
            />
            {zone.label && (
              <text
                x={x((zone.from + zone.to) / 2)}
                y={baseY + 16}
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize={8.5}
                letterSpacing="0.08em"
                fill="var(--emerald)"
              >
                {zone.label}
              </text>
            )}
          </>
        )}

        {/* Baseline — THE redline made structural. */}
        <line x1={x(0)} y1={baseY} x2={x(100)} y2={baseY} stroke="var(--hairline-strong)" strokeWidth={1.5} />

        {/* Minor ticks every 5, majors every 25 with mono numerals. */}
        {Array.from({ length: 21 }, (_, i) => i * 5).map((v) => {
          const major = v % 25 === 0;
          return (
            <line
              key={v}
              x1={x(v)}
              y1={baseY}
              x2={x(v)}
              y2={baseY - (major ? 12 : 6)}
              stroke={major ? 'var(--ink-3)' : 'var(--hairline-strong)'}
              strokeWidth={major ? 1.5 : 1}
            />
          );
        })}
        {[0, 25, 50, 75, 100].map((v) => (
          <text
            key={`n${v}`}
            x={x(v)}
            y={baseY + 14}
            textAnchor={v === 0 ? 'start' : v === 100 ? 'end' : 'middle'}
            fontFamily="var(--font-mono)"
            fontSize={9}
            fill="var(--ink-3)"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {v}
          </text>
        ))}

        {/* Optional redline tick (e.g. THE LINE at 65). */}
        {redlineAt !== undefined && (
          <>
            <line
              x1={x(redlineAt)}
              y1={baseY - 16}
              x2={x(redlineAt)}
              y2={baseY + 3}
              stroke="var(--red)"
              strokeWidth={2}
            />
            {redlineLabel && (
              <text
                x={x(redlineAt)}
                y={baseY - 21}
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize={8.5}
                letterSpacing="0.08em"
                fill="var(--red)"
              >
                {redlineLabel}
              </text>
            )}
          </>
        )}

        {/* Needle — Forge Orange, spring-driven; parked ghost when UNMEASURED. */}
        {measured ? (
          animated ? (
            <motion.g style={{ x: 0 }}>
              <motion.line
                x1={needleX}
                x2={needleX}
                y1={baseY - 22}
                y2={baseY + 4}
                stroke="var(--forge)"
                strokeWidth={2.5}
              />
              <motion.path
                d="M -4 0 L 4 0 L 0 6 Z"
                fill="var(--forge)"
                style={{ x: needleX, y: baseY - 27 }}
              />
            </motion.g>
          ) : (
            <g>
              <line
                x1={staticX}
                x2={staticX}
                y1={baseY - 22}
                y2={baseY + 4}
                stroke="var(--forge)"
                strokeWidth={2.5}
              />
              <path d={`M ${staticX - 4} ${baseY - 27} L ${staticX + 4} ${baseY - 27} L ${staticX} ${baseY - 21} Z`} fill="var(--forge)" />
            </g>
          )
        ) : (
          <line
            x1={x(0)}
            x2={x(0)}
            y1={baseY - 22}
            y2={baseY + 4}
            stroke="var(--hairline-strong)"
            strokeWidth={2.5}
          />
        )}
      </svg>
    </div>
  );
}
