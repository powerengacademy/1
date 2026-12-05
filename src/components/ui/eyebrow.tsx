import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Eyebrow: a short kicker above a section heading. BRAND_V3 cut the tracked-mono
 * eyebrow (an AI-landing-page tell): this is now a plain semibold sans label in
 * secondary ink with an optional short ink rule. Use it rarely; real instrument
 * labels (paper codes, units) belong in a Nameplate or mono readout instead.
 */
export interface EyebrowProps extends React.HTMLAttributes<HTMLParagraphElement> {
  withRule?: boolean;
}

export function Eyebrow({ withRule = true, className, children, ...props }: EyebrowProps) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 font-sans text-[14px] font-semibold leading-tight text-text-secondary',
        className,
      )}
      {...props}
    >
      {withRule && <span aria-hidden="true" className="h-[3px] w-5 bg-text" />}
      {children}
    </p>
  );
}
