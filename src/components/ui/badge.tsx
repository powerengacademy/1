import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Badge / Pill / Tag — compact status or metadata label. Tones mirror the
 * prototype's indicator-lamp palette. Status is conveyed by TEXT, never color
 * alone (WCAG); any glyph the caller passes is decorative.
 */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-pill border px-2.5 py-0.5 text-label font-medium leading-none',
  {
    variants: {
      tone: {
        // One color = one meaning (DECISIONS LEDGER).
        // forge — live/now/next. The label uses the deeper forge-HOT shade (not the
        // base accent) so the 11px text clears WCAG AA on the forge-soft fill:
        // base #c2410c on the fill was 4.44:1 (fail); forge-hot #9a3412 is 6.0:1 (pass).
        live: 'border-accent-line bg-accent-soft text-accent-hover',
        // Darker emerald/amber TEXT so the 11px label clears WCAG AA (4.5:1) on the
        // soft fills — the bright tokens are kept for borders/fills, not small text.
        success: 'border-success-border bg-success-soft text-success-text', // emerald — earned/correct
        amber: 'border-warning-border bg-warning-soft text-warning-text', // amber — needs-work
        partial: 'border-warning-border bg-warning-soft text-warning-text',
        neutral: 'border-border bg-surface-2 text-text-secondary',
        fault: 'border-danger-border bg-danger-soft text-danger',
      },
      mono: { true: 'font-mono', false: 'font-sans font-medium uppercase tracking-label' },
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
