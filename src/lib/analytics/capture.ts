import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { reportServerError } from '@/lib/monitoring/report';
import type { AnalyticsEvent } from './events';

/**
 * @module lib/analytics/capture (server)
 * Writes a validated analytics event to the owned-data store (service role, so
 * it works regardless of RLS and cannot be spoofed beyond the validated route).
 * BEST-EFFORT: analytics must never break a user flow, so this swallows all
 * errors. Call it from server actions, route handlers, and the Stripe webhook.
 */

export interface CaptureInput {
  event: AnalyticsEvent;
  userId?: string | null;
  /** Anonymous funnel id for pre-signup attribution. */
  anonId?: string | null;
  /** Primitive props only (kept JSON-clean for the dashboard). */
  props?: Record<string, string | number | boolean | null>;
  path?: string | null;
}

export async function captureServerEvent(input: CaptureInput): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from('analytics_events').insert({
      event: input.event,
      user_id: input.userId ?? null,
      anon_id: input.anonId ?? null,
      props: (input.props ?? {}) as Record<string, string | number | boolean | null>,
      path: input.path ?? null,
    });
  } catch (e) {
    reportServerError(e, { boundary: 'analytics/capture', event: input.event });
  }
}
