import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Callout / ExplainPanel — recessed iron box with a 3px left accent rule.
 * The prototype uses this for instructor rationale + explanations; it is the
 * host for "plant-floor anchoring" copy (§4). Also the base for the offline-coach
 * / error banner (use tone="fault").
 */
export const calloutVariants = cva('rounded-md border-l-[3px] bg-bg px-4 py-3 text-body', {
  variants: {
    tone: {
      // One color = one meaning (DECISIONS LEDGER).
      amber: 'border-l-warning bg-warning-soft text-text', // amber — instructive watch-out
      live: 'border-l-accent bg-accent-soft text-text', // indigo — live/now/positive plan info
      info: 'border-l-accent bg-accent-soft text-text', // indigo (alias of live)
      success: 'border-l-success bg-success-soft text-text', // emerald — earned/correct
      fault: 'border-l-danger bg-danger-soft text-text',
      neutral: 'border-l-border text-text-secondary',
    },
  },
  defaultVariants: { tone: 'amber' },
});

export interface CalloutProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof calloutVariants> {}

export function Callout({ className, tone, ...props }: CalloutProps) {
  return <div className={cn(calloutVariants({ tone }), className)} {...props} />;
}
