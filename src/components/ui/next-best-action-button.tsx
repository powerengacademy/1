import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { NextAction } from '@/contracts';
import { Button } from './button';
import { cn } from '@/lib/utils';

/**
 * NextBestActionButton — THE flow-engine CTA shell (Hick's Law "one primary action
 * per screen", §3/§6). Renders the single next best action the flow engine returns
 * as a big amber Button-as-Link to `action.href` with `action.label`.
 *
 * Shell only: this component just renders whatever NextAction it is handed (the
 * resolver logic ships in module E). The container is aria-live="polite" so a
 * label that changes in place is announced. `reason` is exposed to screen readers
 * (and optionally shown) so the choice is explained, not just presented.
 */
export interface NextBestActionButtonProps extends React.HTMLAttributes<HTMLDivElement> {
  action: NextAction;
  /** Show the engine's reason text beneath the button (default true). */
  showReason?: boolean;
  /** While the engine computes; renders a disabled placeholder. */
  loading?: boolean;
}

export function NextBestActionButton({
  action,
  showReason = true,
  loading = false,
  className,
  ...props
}: NextBestActionButtonProps) {
  return (
    <div
      aria-live="polite"
      className={cn('flex w-full flex-col items-stretch gap-2', className)}
      {...props}
    >
      {loading ? (
        <Button size="lg" fullWidth disabled loading aria-label="Finding your next best step">
          Finding your next step…
        </Button>
      ) : (
        <Button asChild size="lg" fullWidth>
          <Link href={action.href}>
            {action.label}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </Button>
      )}
      {showReason && !loading && action.reason && (
        <p className="text-center text-label text-text-muted">{action.reason}</p>
      )}
    </div>
  );
}
