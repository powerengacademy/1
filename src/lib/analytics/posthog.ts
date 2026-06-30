'use client';

import posthog from 'posthog-js';
import { env } from '@/lib/env';

/**
 * PostHog product-analytics stub (CLAUDE.md §7). No-ops unless
 * NEXT_PUBLIC_POSTHOG_KEY is set, so it is safe to call everywhere from day one.
 */
let initialized = false;

export function initPostHog(): void {
  if (initialized || typeof window === 'undefined' || !env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    capture_pageview: true,
    person_profiles: 'identified_only',
  });
  initialized = true;
}

export function capturePostHog(event: string, properties?: Record<string, unknown>): void {
  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.capture(event, properties);
}

export function identifyPostHog(distinctId: string, properties?: Record<string, unknown>): void {
  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return;
  posthog.identify(distinctId, properties);
}
