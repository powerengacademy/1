import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * HazardStripe — yellow/black 45° stripe. Purely decorative (aria-hidden). Per
 * BRAND_V3 §2 it belongs ONLY on pass-line / exam-conditions moments (mock exam
 * header, "below 65" alarms), never as general decoration.
 */
export interface HazardStripeProps {
  className?: string;
  /** Stripe height in px. Default 8. */
  height?: number;
}

export function HazardStripe({ className, height = 8 }: HazardStripeProps) {
  return (
    <div
      aria-hidden="true"
      data-hazard-stripe=""
      className={cn('w-full shrink-0', className)}
      style={{
        height,
        backgroundImage:
          'repeating-linear-gradient(-45deg, var(--color-hivis) 0 10px, var(--color-text) 10px 20px)',
      }}
    />
  );
}
