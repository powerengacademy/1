import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Stat / Readout — the instrument-panel metric tile: a large mono figure with a
 * small uppercase caption beneath. The caption is the accessible name for the value.
 */
export interface StatProps extends React.HTMLAttributes<HTMLDivElement> {
  value: React.ReactNode;
  label: string;
  /**
   * One color = one meaning (DECISIONS LEDGER):
   * - `live`    indigo  — live/now/next-action
   * - `success` emerald — earned/mastered/correct
   * - `amber`/`warning` amber — needs-work / below the line
   * - `default` neutral ink
   */
  tone?: 'live' | 'success' | 'amber' | 'warning' | 'default';
  align?: 'left' | 'center';
}

const toneClass = {
  live: 'text-accent',
  success: 'text-success-text',
  // Darker amber for the readout so it clears AA even at smaller reuse sizes
  // (bright --warning is borderline on the near-white surface).
  amber: 'text-warning-text',
  warning: 'text-warning-text',
  default: 'text-text',
} as const;

export function Stat({ value, label, tone = 'default', align = 'left', className, ...rest }: StatProps) {
  return (
    <div className={cn(align === 'center' && 'text-center', className)} {...rest}>
      <div className={cn('font-mono text-2xl font-bold leading-none', toneClass[tone])}>{value}</div>
      <div className="mt-1.5 font-sans text-micro uppercase tracking-wide text-text-secondary">{label}</div>
    </div>
  );
}
