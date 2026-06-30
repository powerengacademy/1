import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Skeleton — loading placeholder that preserves layout/perceived performance.
 * V2: a soft shimmer SWEEP across a cool-grey block (not a spinner, not a harsh
 * pulse). The shimmer is neutralized under prefers-reduced-motion (global rule
 * stops the animation; the static block remains). Marked aria-hidden; pair with
 * an aria-busy region or a visually-hidden "Loading".
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('relative overflow-hidden rounded-md bg-surface-2', className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -translate-x-full animate-shimmer bg-shimmer"
      />
    </div>
  );
}
