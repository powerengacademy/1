import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Eyebrow — the indigo, letter-spaced MONO kicker label with a leading rule, used
 * above section headings (the "panel legend" look). V2 §2: eyebrows are mono with
 * tracked figures.
 */
export interface EyebrowProps extends React.HTMLAttributes<HTMLParagraphElement> {
  withRule?: boolean;
}

export function Eyebrow({ withRule = true, className, children, ...props }: EyebrowProps) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 font-mono text-eyebrow font-semibold uppercase tracking-eyebrow text-accent',
        className,
      )}
      {...props}
    >
      {withRule && <span aria-hidden="true" className="h-px w-6 bg-accent" />}
      {children}
    </p>
  );
}
