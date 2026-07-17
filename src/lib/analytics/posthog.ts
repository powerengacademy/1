'use client';

import { env } from '@/lib/env';

/**
 * PostHog product-analytics (CLAUDE.md §7), loaded LAZILY. posthog-js is
 * ~212KB minified and used to be statically imported here — shipped inside the
 * root-layout provider on every page even with no key configured. Now the
 * library is `import()`ed only when initPostHog runs WITH a key present, so:
 *   - key absent: zero posthog-js bytes ever load (calls below no-op), and
 *   - key present: the chunk loads after hydration (initPostHog fires from the
 *     AnalyticsProvider's useEffect), off the critical path.
 * Calls made while the chunk is in flight are queued and flushed on arrival —
 * callers never need to know whether the library has loaded yet.
 */
type PostHogClient = (typeof import('posthog-js'))['default'];

let client: PostHogClient | null = null;
let initStarted = false;
/** Calls issued before the chunk arrived; flushed (in order) once init completes. */
let pending: Array<(ph: PostHogClient) => void> = [];
/** Bound queue so an offline session with a configured key can't grow it forever. */
const PENDING_MAX = 100;

function run(fn: (ph: PostHogClient) => void): void {
  if (client) {
    fn(client);
  } else if (pending.length < PENDING_MAX) {
    pending.push(fn);
  }
}

export function initPostHog(): void {
  const key = env.NEXT_PUBLIC_POSTHOG_KEY;
  if (initStarted || typeof window === 'undefined' || !key) return;
  initStarted = true;
  void import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
        capture_pageview: true,
        person_profiles: 'identified_only',
      });
      client = posthog;
      const queued = pending;
      pending = [];
      for (const fn of queued) fn(posthog);
    })
    .catch(() => {
      // Chunk failed to load (offline / blocked) — analytics must never break
      // the app. Drop the queue and allow a future initPostHog call to retry.
      pending = [];
      initStarted = false;
    });
}

export function capturePostHog(event: string, properties?: Record<string, unknown>): void {
  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return;
  run((ph) => ph.capture(event, properties));
}

export function identifyPostHog(distinctId: string, properties?: Record<string, unknown>): void {
  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return;
  run((ph) => ph.identify(distinctId, properties));
}
