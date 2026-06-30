import { capturePostHog } from './posthog';
import { trackPlausible } from './plausible';

export { initPostHog, capturePostHog, identifyPostHog } from './posthog';
export { trackPlausible, isPlausibleEnabled } from './plausible';

/**
 * Unified analytics event. Fans out to PostHog (product) + Plausible (web).
 * Both are no-ops until their keys are configured, so call freely. Custom
 * learning-analytics tables (study_days, attempts, pass_reports) are separate
 * and live in Postgres.
 */
export function track(event: string, properties?: Record<string, unknown>): void {
  capturePostHog(event, properties);
  // Plausible only accepts primitive prop values.
  const plausibleProps = properties
    ? Object.fromEntries(
        Object.entries(properties).filter(
          ([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean',
        ),
      )
    : undefined;
  trackPlausible(event, plausibleProps as Record<string, string | number | boolean> | undefined);
}
