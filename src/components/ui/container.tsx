import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Container — the max-w-content (1080px) centered wrapper with the prototype's
 * 20px horizontal gutter. Presentational (server). Use `as` for semantics.
 */
export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
}

export function Container({ as, className, ...props }: ContainerProps) {
  const Tag: React.ElementType = as ?? 'div';
  return <Tag className={cn('mx-auto w-full max-w-content px-5', className)} {...props} />;
}
