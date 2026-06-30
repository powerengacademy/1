import { capturePostHog } from '@/lib/analytics';

/**
 * @module lib/monitoring/report
 * The ONE place client + server code reports an unhandled failure, so production
 * issues actually surface (CLAUDE.md "error monitoring wired"). Today it fans out
 * to PostHog (client) + structured console (server); both are the seam a real
 * provider (Sentry) drops into later without touching call sites.
 *
 * Reporting must NEVER throw — a failure in the reporter can't be allowed to mask
 * or compound the original error.
 */

export interface ErrorContext {
  /** Where it happened, e.g. 'app/error-boundary', 'practice-runner', 'api/tutor'. */
  boundary?: string;
  /** Next.js error digest (server-component errors carry one). */
  digest?: string;
  /** Anything else useful for triage (route, ids) — keep it primitive + non-PII. */
  [key: string]: unknown;
}

function normalize(error: unknown): { message: string; stack?: string; name: string } {
  if (error instanceof Error) {
    return { message: error.message, stack: error.stack, name: error.name };
  }
  return { message: typeof error === 'string' ? error : 'Unknown error', name: 'NonError' };
}

/**
 * Report a client-side error (error boundaries, caught async UI failures).
 * Safe to call from Client Components.
 */
export function reportError(error: unknown, context: ErrorContext = {}): void {
  try {
    const { message, stack, name } = normalize(error);
    capturePostHog('client_error', {
      message,
      name,
      stack: stack?.slice(0, 2000),
      ...context,
    });
    if (typeof console !== 'undefined') {
      // eslint-disable-next-line no-console
      console.error(`[client_error]${context.boundary ? ` (${context.boundary})` : ''}`, error);
    }
  } catch {
    // Never let the reporter throw.
  }
}

/**
 * Report a server-side error (route handlers, server actions, RSC data loaders).
 * Structured so log-based alerting can key off the `[server_error]` tag; swap the
 * body for a Sentry/console transport later without changing callers.
 */
export function reportServerError(error: unknown, context: ErrorContext = {}): void {
  try {
    const { message, stack, name } = normalize(error);
    // eslint-disable-next-line no-console
    console.error(
      `[server_error]${context.boundary ? ` (${context.boundary})` : ''}`,
      JSON.stringify({ message, name, ...context }),
      stack ?? '',
    );
  } catch {
    // Never let the reporter throw.
  }
}
