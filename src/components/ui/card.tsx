import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Card / Panel: the fundamental container. Hi-Vis: a flat white surface on the
 * cool grey ground, a 1px hairline edge, 8px max radius, no soft shadow (depth
 * comes from contrast and edges, like an HMI). `feature` takes a blueprint edge;
 * `interactive` swaps its edge to blueprint on hover (no lift). Cards pad 24px.
 */
export const cardVariants = cva('rounded-lg border text-text', {
  variants: {
    variant: {
      default: 'border-border bg-surface-1',
      feature: 'border-accent bg-surface-1',
      dashed: 'border-dashed border-border bg-transparent',
    },
    interactive: {
      true: 'cursor-pointer transition-[border-color,box-shadow] duration-fast ease-standard hover:border-accent hover:shadow-raised',
    },
    padding: {
      none: 'p-0',
      sm: 'p-4',
      // Part 0.4: 20px mobile / 24px desktop.
      md: 'p-5 sm:p-6',
      lg: 'p-6 sm:p-8',
    },
  },
  defaultVariants: { variant: 'default', padding: 'md' },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** Render as a different element (e.g. 'section', 'article') for semantics. */
  as?: React.ElementType;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(function Card(
  { className, variant, interactive, padding, as, ...props },
  ref,
) {
  const Tag: React.ElementType = as ?? 'div';
  return (
    <Tag
      ref={ref}
      className={cn(cardVariants({ variant, interactive, padding }), className)}
      {...props}
    />
  );
});

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-3 flex flex-col gap-1', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-serif text-h3 font-bold', className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-body text-text-secondary', className)} {...props} />;
}
