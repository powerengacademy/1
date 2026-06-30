'use client';

import { track } from './index';
import { ANON_ID_KEY, getOrCreateAnonId } from './anon-id';
import type { AnalyticsEvent } from './events';

/**
 * @module lib/analytics/track-event (client)
 * The single client entry point for analytics. Fires the event into BOTH:
 *   1. our owned-data store (POST /api/analytics) — powers the founder dashboard
 *      and works with zero third-party config; and
 *   2. PostHog + Plausible via track() — optional product/web layers.
 * Fire-and-forget: a tracking failure never throws into the UI.
 */
export function trackEvent(
  event: AnalyticsEvent,
  props?: Record<string, string | number | boolean | null>,
): void {
  // Owned-data store (reliable, dashboard source of truth).
  try {
    const body = JSON.stringify({
      event,
      anonId: getOrCreateAnonId(),
      path: typeof window !== 'undefined' ? window.location.pathname : undefined,
      props,
    });
    // keepalive so the beacon survives a navigation (e.g. funnel step → next).
    void fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // never throw from analytics
  }

  // Optional product/web analytics layers (no-op without keys).
  track(event, props);
}

export { ANON_ID_KEY };
