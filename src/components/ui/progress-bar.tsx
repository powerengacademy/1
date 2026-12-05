import * as React from 'react';
import { cn } from '@/lib/utils';
import { clampMastery } from '@/contracts';

/**
 * ProgressBar — linear completion indicator (distinct from the radial GaugeDial).
 * `gradient` uses the prototype's amber->live "heating toward mastery" fill.
 * Exposes proper progressbar ARIA; width transition is reduced-motion-safe.
 */
export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0-100
  gradient?: boolean;
  /** Accessible label for the bar (required for a meaningful a11y name). */
  label?: string;
}

export function ProgressBar({ value, gradient = false, label, className, ...rest }: ProgressBarProps) {
  const pct = clampMastery(value);
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-2 w-full overflow-hidden rounded-[2px] bg-surface-2', className)}
      {...rest}
    >
      <div
        className={cn('h-full rounded-[2px] transition-[width] duration-slow ease-standard', gradient ? 'bg-progress' : 'bg-accent')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
