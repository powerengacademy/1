import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Badge / Pill / Tag — compact status or metadata label. Tones mirror the
 * prototype's indicator-lamp palette. Status is conveyed by TEXT, never color
 * alone (WCAG); any glyph the caller passes is decorative.
 */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-label font-medium leading-none',
  {
    variants: {
      tone: {
        // One color = one meaning (DECISIONS LEDGER).
        // live/now/next: blueprint-hover text on the blueprint-soft fill (~10:1).
        live: 'border-accent-line bg-accent-soft text-accent-hover',
        // Darker emerald/amber TEXT so the 11px label clears WCAG AA (4.5:1) on the
        // soft fills — the bright tokens are kept for borders/fills, not small text.
        success: 'border-success-border bg-success-soft text-success-text', // emerald — earned/correct
        amber: 'border-warning-border bg-warning-soft text-warning-text', // amber — needs-work
        partial: 'border-warning-border bg-warning-soft text-warning-text',
        neutral: 'border-border bg-surface-2 text-text-secondary',
        fault: 'border-danger-border bg-danger-soft text-danger-text',
      },
      mono: { true: 'font-mono', false: 'font-sans font-semibold uppercase tracking-[0.06em]' },
    },
    defaultVariants: { tone: 'neutral', mono: false },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, mono, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, mono }), className)} {...props} />;
}
