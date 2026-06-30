'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * SuggestionChip — a pill button (the prototype `.chip`: "Teach next", "Quiz me",
 * "I'm lost"). Real <button>, ≥44px tap target, Inter label, visible focus ring.
 * Use inside ChipRow for a horizontally scrollable, keyboard-reachable row.
 */
export interface SuggestionChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

export const SuggestionChip = React.forwardRef<HTMLButtonElement, SuggestionChipProps>(
  function SuggestionChip({ className, type = 'button', ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex min-h-[44px] flex-none items-center rounded-pill border border-border bg-surface-2 px-4 py-2.5 font-sans text-[12.5px] font-semibold uppercase tracking-btn text-text-secondary',
          'transition-colors duration-fast hover:enabled:border-accent hover:enabled:text-accent',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
          'disabled:cursor-default disabled:opacity-40',
          className,
        )}
        {...props}
      />
    );
  },
);

/**
 * ChipRow — horizontally scrollable container for SuggestionChips. Hidden
 * scrollbar (matches prototype); chips remain keyboard-tabbable so the row is
 * accessible without a pointer.
 */
export function ChipRow({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex gap-2 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}
      {...props}
    />
  );
}
