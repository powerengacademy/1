import * as React from 'react';
import { AlertTriangle, Inbox, Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

/**
 * @module components/ui/state
 * The shared, accessible LOADING / EMPTY / ERROR states every route reuses, so the
 * hardening sweep produces ONE consistent vocabulary instead of ad-hoc per-page
 * markup (CLAUDE.md "real loading, empty, error states — no white-screens").
 *
 * - All actions are >=44px touch targets (Fitts's Law / mobile).
 * - Live regions: LoadingState is role="status" aria-busy; ErrorState is
 *   role="alert" so screen readers announce failures.
 * - Motion (spinner) is neutralized under the global prefers-reduced-motion rule.
 */

function StateShell({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-12 text-center',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface LoadingStateProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Announced + shown label. Defaults to "Loading…". */
  label?: string;
}

/** Centered loading indicator with an accessible live-region label. */
export function LoadingState({ label = 'Loading…', className, ...props }: LoadingStateProps) {
  return (
    <StateShell role="status" aria-busy="true" className={className} {...props}>
      <Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" />
      <p className="text-body text-text-secondary">{label}</p>
    </StateShell>
  );
}

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  /** Optional CTA (e.g. a <Button asChild><Link/></Button>). */
  action?: React.ReactNode;
}

/** Calm, encouraging empty state (no progress / nothing due / all mastered). */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <StateShell className={className} {...props}>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-surface-2 text-text-muted">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="font-serif text-xl font-semibold text-text">{title}</h2>
      {description && <p className="text-body text-text-secondary">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </StateShell>
  );
}

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: React.ReactNode;
  /** When provided, renders a >=44px "Try again" button wired to it. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Optional extra content under the button (e.g. a "Report a problem" link). */
  children?: React.ReactNode;
}

/** Failure state for error boundaries + failed fetches. Announced via role="alert". */
export function ErrorState({
  title = 'Something went wrong',
  description = "We hit a problem loading this. It's on our side — please try again.",
  onRetry,
  retryLabel = 'Try again',
  children,
  className,
  ...props
}: ErrorStateProps) {
  return (
    <StateShell role="alert" className={className} {...props}>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="font-serif text-xl font-semibold text-text">{title}</h2>
      {description && <p className="text-body text-text-secondary">{description}</p>}
      {onRetry && (
        <Button type="button" onClick={onRetry} className="mt-2 min-h-[44px]">
          {retryLabel}
        </Button>
      )}
      {children}
    </StateShell>
  );
}
