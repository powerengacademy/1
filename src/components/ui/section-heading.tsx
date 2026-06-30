import * as React from 'react';
import { Eyebrow } from './eyebrow';
import { cn } from '@/lib/utils';

/**
 * SectionHeading — the prototype `.sec-head`: an Eyebrow kicker, an h2 title, and
 * an optional sub line. Presentational layout/typography primitive (server).
 */
export interface SectionHeadingProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Optional eyebrow kicker above the title. */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  /** Optional supporting line beneath the title. */
  sub?: React.ReactNode;
  /** Center the heading block (default left). */
  align?: 'left' | 'center';
  /** Heading level for the title element (default h2). */
  as?: 'h1' | 'h2' | 'h3';
}

export function SectionHeading({
  eyebrow,
  title,
  sub,
  align = 'left',
  as: Tag = 'h2',
  className,
  ...props
}: SectionHeadingProps) {
  return (
    <div className={cn('flex flex-col gap-2', align === 'center' && 'items-center text-center', className)} {...props}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      {/* Scale with level (a page H1 reads larger than a section H2) and use the
          font-semibold weight shared by the inline headings, not a one-off bold. */}
      <Tag
        className={cn(
          'font-serif font-semibold text-text',
          Tag === 'h1' ? 'text-display-1' : 'text-display-2',
        )}
      >
        {title}
      </Tag>
      {sub && <p className="max-w-2xl text-sub text-text-secondary">{sub}</p>}
    </div>
  );
}
