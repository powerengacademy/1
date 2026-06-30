'use client';

import * as React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { clampMastery, masteryTone, MASTERY_TONE_COLOR } from '@/contracts';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { useCountUp } from '@/lib/motion/use-count-up';

/**
 * ProgressRing — circular completion indicator for goal-gradient cues
 * ("X% to exam-ready") where the full GaugeDial is too heavy. V2: the arc sweeps
 * to value on a spring and the mono numeral counts up in sync. Shares the gauge
 * threshold color logic via masteryTone. role="img" with an aria-label.
 * Reduced-motion → static final state.
 */
export interface ProgressRingProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0-100
  size?: number;
  thickness?: number;
  showValue?: boolean;
  label?: string;
  /** When true, color by mastery zone; otherwise use the accent color. */
  toned?: boolean;
}

export function ProgressRing({
  value,
  size = 72,
  thickness = 7,
  showValue = true,
  label,
  toned = true,
  className,
  ...rest
}: ProgressRingProps) {
  const reduced = useReducedMotionSafe();
  const pct = clampMastery(value);
  const animated = !reduced;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const color = toned ? MASTERY_TONE_COLOR[masteryTone(pct)] : 'var(--color-accent)';
  const aria = label ? `${label}: ${Math.round(pct)}%` : `${Math.round(pct)}%`;

  const target = useMotionValue(animated ? 0 : pct);
  const spring = useSpring(target, { stiffness: 120, damping: 16, restDelta: 0.1 });
  React.useEffect(() => {
    target.set(pct);
  }, [pct, target]);
  const offset = useTransform(spring, (v) => circumference * (1 - clampMastery(v) / 100));

  const display = useCountUp(pct, 600);
  const staticOffset = circumference * (1 - pct / 100);

  return (
    <div role="img" aria-label={aria} className={cn('inline-block', className)} {...rest}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--gauge-track)"
          strokeWidth={thickness}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: animated ? offset : staticOffset }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        {showValue && (
          <text
            x="50%"
            y="50%"
            dominantBaseline="central"
            textAnchor="middle"
            fill="var(--color-text)"
            fontFamily="var(--font-mono)"
            fontWeight={700}
            fontSize={size * 0.26}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {animated ? display : Math.round(pct)}
          </text>
        )}
      </svg>
    </div>
  );
}
