import 'server-only';
import Stripe from 'stripe';
import { serverEnv } from '@/lib/env.server';

/**
 * @module modules/payments/stripe
 * Lazy, server-only Stripe client factory. CRITICAL (per the build brief): the
 * SDK is NEVER instantiated at module-eval/build time — the app must build green
 * WITHOUT keys. We construct the client inside handlers and throw a clear runtime
 * error if STRIPE_SECRET_KEY is missing. The key is read from env.server (which
 * imports 'server-only'), so it can never leak into a client bundle.
 */

let cached: Stripe | null = null;

/** Pinned API version — explicit so behavior is reproducible across deploys. */
export const STRIPE_API_VERSION = '2024-11-20.acacia' as const;

/**
 * Returns a configured Stripe client, instantiating it on first use. Throws a
 * descriptive error when the secret key is absent so callers (route handlers)
 * can surface a 500 with a clear message rather than a cryptic SDK failure.
 */
export function getStripe(): Stripe {
  if (cached) return cached;
  const key = serverEnv.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      'Stripe is not configured: set STRIPE_SECRET_KEY in the server environment.',
    );
  }
  cached = new Stripe(key, {
    apiVersion: STRIPE_API_VERSION as Stripe.LatestApiVersion,
    typescript: true,
    appInfo: { name: 'Power Engineer Pro', url: 'https://powerengineerpro.ca' },
  });
  return cached;
}

/** True when Stripe checkout can actually run (secret key present). */
export function isStripeConfigured(): boolean {
  return Boolean(serverEnv.STRIPE_SECRET_KEY);
}

/** True when webhook signature verification is possible. */
export function isWebhookConfigured(): boolean {
  return Boolean(serverEnv.STRIPE_SECRET_KEY && serverEnv.STRIPE_WEBHOOK_SECRET);
}
