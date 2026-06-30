'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface BillingToggleProps {
  monthlyCard: React.ReactNode;
  annualCard: React.ReactNode;
  /** Monthly price display string, e.g. "$149/mo" */
  monthlyLabel: string;
  /** Annual price display string, e.g. "$99/mo" */
  annualLabel: string;
}

export function BillingToggle({
  monthlyCard,
  annualCard,
  monthlyLabel,
  annualLabel,
}: BillingToggleProps) {
  const [billing, setBilling] = React.useState<'monthly' | 'annual'>('monthly');

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Billing period"
        className="flex items-center justify-center gap-1 rounded-full border border-border bg-surface-1 p-1"
      >
        <button
          type="button"
          onClick={() => setBilling('monthly')}
          className={cn(
            'flex-1 rounded-full px-4 py-1.5 text-label transition-colors',
            billing === 'monthly'
              ? 'bg-surface-2 font-semibold text-text shadow-sm'
              : 'text-text-muted hover:text-text',
          )}
          aria-pressed={billing === 'monthly'}
        >
          {monthlyLabel}
        </button>
        <button
          type="button"
          onClick={() => setBilling('annual')}
          className={cn(
            'flex-1 rounded-full px-4 py-1.5 text-label transition-colors',
            billing === 'annual'
              ? 'bg-surface-2 font-semibold text-text shadow-sm'
              : 'text-text-muted hover:text-text',
          )}
          aria-pressed={billing === 'annual'}
        >
          {annualLabel}
          <span className="ml-1.5 font-mono text-micro font-bold text-accent">← Popular</span>
        </button>
      </div>
      {billing === 'monthly' ? monthlyCard : annualCard}
    </div>
  );
}
