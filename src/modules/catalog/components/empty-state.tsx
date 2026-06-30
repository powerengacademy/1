import * as React from 'react';
import { Card } from '@/components/ui';

/**
 * EmptyState — graceful "no content yet" panel. There is no seeded catalog
 * content in Phase 2 (CLAUDE.md §13 scope), so every catalog surface degrades
 * to this rather than rendering a broken page. Server component.
 */
export interface EmptyStateProps {
  title: string;
  message: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export function EmptyState({ title, message, icon, children }: EmptyStateProps) {
  return (
    <Card variant="dashed" padding="lg" className="flex flex-col items-center gap-3 text-center">
      {icon && (
        <span aria-hidden="true" className="text-text-muted">
          {icon}
        </span>
      )}
      <h2 className="font-saira text-h3 font-bold text-text">{title}</h2>
      <p className="max-w-md text-body text-text-secondary">{message}</p>
      {children}
    </Card>
  );
}
