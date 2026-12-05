import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PRICES_CAD } from '@/contracts';

/**
 * The marketing site's ONE primary action (BRAND_V3 §4, Hick: one primary per
 * screen): "Take the free check" on a hi-vis fill. Ink text on yellow, always;
 * never yellow text on a light ground. Server component (a plain Link).
 */
export const FREE_CHECK_LABEL = 'Take the free check';
export const FREE_CHECK_HREF = '/onboarding';

const HIVIS =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn bg-hivis font-sans font-semibold text-text transition-[background-color,transform] duration-fast hover:bg-hivis-hover active:translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2';

export function FreeCheckLink({
  size = 'lg',
  label = FREE_CHECK_LABEL,
  onIron = false,
  className,
}: {
  size?: 'md' | 'lg';
  label?: string;
  /** Offsets the focus ring against the dark chrome instead of the page ground. */
  onIron?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={FREE_CHECK_HREF}
      className={cn(
        HIVIS,
        size === 'lg' ? 'h-14 px-7 text-[17px]' : 'h-12 px-5 text-[15px]',
        onIron ? 'focus-visible:ring-accent-bright focus-visible:ring-offset-iron' : 'focus-visible:ring-offset-bg',
        className,
      )}
    >
      {label}
    </Link>
  );
}

/**
 * The secondary action: a text link to the bank's price. Deliberately a link, not
 * a second button, so the free check stays the only heavy target on screen.
 */
export function BankPriceLink({
  onIron = false,
  href = '/pricing',
  className,
  children,
}: {
  onIron?: boolean;
  href?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex min-h-11 items-center rounded-sm font-medium underline decoration-1 underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px]',
        onIron
          ? 'text-on-iron hover:text-white focus-visible:ring-accent-bright'
          : 'text-accent hover:text-accent-hover focus-visible:ring-accent',
        className,
      )}
    >
      {children ?? <>Or get the full bank for ${PRICES_CAD.PRACTICE_MONTHLY} a month</>}
    </Link>
  );
}
