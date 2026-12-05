import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Logsheet actions. Square, printed, heavy. ONE `primary` per screen (Hick): a
 * solid ink slab that is the darkest thing on a white page. `mark` is the
 * highlighter fill for dark bands. `quiet` is a ruled text link.
 */
type Variant = 'primary' | 'mark' | 'outline' | 'quiet' | 'outline-night';

const BASE =
  'group inline-flex items-center justify-center gap-3 whitespace-nowrap font-ls font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:translate-y-px motion-reduce:transition-none';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-ls-ink text-ls-paper shadow-[4px_4px_0_0_rgb(var(--ls-mark))] hover:shadow-[6px_6px_0_0_rgb(var(--ls-mark))] hover:-translate-x-px hover:-translate-y-px',
  mark: 'bg-ls-mark text-ls-ink shadow-[4px_4px_0_0_rgb(var(--ls-paper)/0.18)] hover:bg-[rgb(236_255_110)]',
  outline: 'border-[1.5px] border-ls-ink bg-ls-paper text-ls-ink hover:bg-ls-sheet',
  'outline-night': 'border-[1.5px] border-ls-dim/60 text-ls-paper hover:border-ls-paper',
  quiet:
    'min-h-11 px-0 text-ls-ink underline decoration-ls-ink/40 decoration-1 underline-offset-[5px] hover:decoration-ls-pen hover:decoration-2',
};

const SIZES = {
  md: 'h-12 px-5 text-[15px]',
  lg: 'h-14 px-7 text-[17px]',
  xl: 'h-16 px-8 text-[18px]',
};

export interface LsLinkProps {
  href: string;
  variant?: Variant;
  size?: keyof typeof SIZES;
  arrow?: boolean;
  className?: string;
  children: React.ReactNode;
  /** Small mono readout on the right of the label, e.g. a price. */
  meta?: React.ReactNode;
}

export function LsLink({ href, variant = 'primary', size = 'lg', arrow, className, children, meta }: LsLinkProps) {
  return (
    <Link href={href} className={cn(BASE, VARIANTS[variant], variant !== 'quiet' && SIZES[size], className)}>
      <span>{children}</span>
      {meta ? (
        <span
          className={cn(
            'readout border-l pl-3 text-[13px] font-medium',
            variant === 'primary' ? 'border-ls-paper/25 text-ls-mark' : 'border-current/25 opacity-80',
          )}
        >
          {meta}
        </span>
      ) : null}
      {arrow ? (
        <ArrowRight
          aria-hidden="true"
          className="h-[18px] w-[18px] transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
          strokeWidth={2.25}
        />
      ) : null}
    </Link>
  );
}

/** The house mark: a chart disc with one pen stroke. */
export function LsMark({ className, night = false }: { className?: string; night?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('h-7 w-7 shrink-0', className)}>
      <circle cx="16" cy="16" r="14.5" fill={night ? 'rgb(var(--ls-night))' : 'rgb(var(--ls-paper))'} stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
      <circle cx="16" cy="16" r="2.4" fill="currentColor" />
      <path d="M7.5 18.5 C10 9, 14 22, 17 12 S 23 8, 25 15" fill="none" stroke="rgb(var(--ls-pen))" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
