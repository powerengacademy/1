/**
 * @module modules/payments/webhook-logic
 * PURE webhook interpretation: maps Stripe's statuses + objects to our domain
 * shapes (subscription upserts, enrollment grants). No SDK calls, no DB calls —
 * fully unit-testable. The route handler verifies the signature, then feeds the
 * parsed objects through these helpers and applies the results via the admin
 * client (fulfillment.ts).
 */
import type { SubscriptionStatus } from '@/contracts';
import { PRICE_KEYS } from '@/contracts';
import { tierForPriceKey } from './pricing';
import type { SubscriptionTier } from '@/contracts';

/** Paper Pass keys MUST carry a resolved paper — never grant a whole class for one. */
const PAPER_PASS_KEYS: readonly string[] = [PRICE_KEYS.PAPER_PASS_4TH, PRICE_KEYS.PAPER_PASS_3RD];

/** Stripe subscription.status strings we recognize. */
type StripeSubStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'incomplete_expired'
  | 'unpaid'
  | 'paused';

/**
 * Map a Stripe subscription status to our SubscriptionStatus enum. Unknown
 * values fall back to 'incomplete' (the safest non-entitling state) so a future
 * Stripe status can never silently grant access.
 */
export function mapStripeStatus(status: string): SubscriptionStatus {
  const known: Record<StripeSubStatus, SubscriptionStatus> = {
    trialing: 'trialing',
    active: 'active',
    past_due: 'past_due',
    canceled: 'canceled',
    incomplete: 'incomplete',
    incomplete_expired: 'incomplete_expired',
    unpaid: 'unpaid',
    paused: 'paused',
  };
  return known[status as StripeSubStatus] ?? 'incomplete';
}

/** The event types this module acts on; everything else is acknowledged + ignored. */
export const HANDLED_EVENTS = [
  'checkout.session.completed',
  // Delayed-payment methods clear after the completed event — fulfill on this too.
  'checkout.session.async_payment_succeeded',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  // Refund + chargeback → revoke the matching one-time enrollment.
  'charge.refunded',
  'charge.dispute.created',
] as const;
export type HandledEvent = (typeof HANDLED_EVENTS)[number];

export function isHandledEvent(type: string): type is HandledEvent {
  return (HANDLED_EVENTS as readonly string[]).includes(type);
}

/** Normalized subscription upsert derived from a Stripe subscription object. */
export interface SubscriptionUpsert {
  userId: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  priceId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Per-paper Practice scope (0029): the course + paper the subscription covers. Null
   *  for non-practice (or legacy) subscriptions. */
  courseId: string | null;
  paperId: string | null;
}

/** The minimal Stripe-subscription shape we read (decoupled from the SDK types). */
export interface ParsedStripeSubscription {
  id: string;
  customer: string | null;
  status: string;
  cancel_at_period_end: boolean;
  current_period_end: number | null;
  /** The price key (lookup_key) of the first line item, if resolvable. */
  priceKey: string | null;
  /** The Stripe price id of the first line item. */
  priceId: string | null;
  /** The app user id, propagated via subscription/customer metadata. */
  userId: string | null;
  /** Practice per-paper scope, propagated via subscription metadata (0029). */
  courseId: string | null;
  paperId: string | null;
}

/**
 * Build a SubscriptionUpsert from a parsed Stripe subscription. Returns null when
 * we cannot attribute the subscription to a user (no metadata) — the caller logs
 * and skips rather than writing an orphaned row.
 */
export function subscriptionUpsertFromStripe(
  sub: ParsedStripeSubscription,
): SubscriptionUpsert | null {
  if (!sub.userId) return null;
  return {
    userId: sub.userId,
    tier: tierForPriceKey(sub.priceKey),
    status: mapStripeStatus(sub.status),
    stripeCustomerId: sub.customer,
    stripeSubscriptionId: sub.id,
    priceId: sub.priceId,
    currentPeriodEnd: epochToIso(sub.current_period_end),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    courseId: sub.courseId,
    paperId: sub.paperId,
  };
}

/**
 * A one-time enrollment grant derived from a completed checkout. `paperId` null
 * = a whole-class Class Pass; `paperId` set = a Paper Pass scoped to that paper.
 */
export interface EnrollmentGrant {
  userId: string;
  courseId: string;
  paperId: string | null;
  source: 'level_pass';
  /** The Stripe payment_intent id, so a later refund/chargeback can revoke this row. */
  stripePaymentId: string | null;
}

/**
 * Derive an enrollment grant from a completed checkout session's metadata.
 * Returns null for non-one-time sessions (subscriptions grant via tier, not
 * enrollment rows). The checkout route stamps userId + courseId + priceKey, and
 * — for a Paper Pass — the resolved paperId, into session metadata.
 */
export function enrollmentGrantFromCheckout(meta: {
  userId?: string | null;
  courseId?: string | null;
  paperId?: string | null;
  priceKey?: string | null;
  stripePaymentId?: string | null;
}): EnrollmentGrant | null {
  if (tierForPriceKey(meta.priceKey) !== 'level_pass') return null;
  if (!meta.userId || !meta.courseId) return null;
  // Defense in depth (security review): a Paper Pass key with no resolved paper
  // must FAIL CLOSED here too — never silently grant a whole class at the single-
  // paper price, even for a session created outside the checkout route.
  if (meta.priceKey && PAPER_PASS_KEYS.includes(meta.priceKey) && !meta.paperId) return null;
  return {
    userId: meta.userId,
    courseId: meta.courseId,
    paperId: meta.paperId ?? null,
    source: 'level_pass',
    stripePaymentId: meta.stripePaymentId ?? null,
  };
}

/** Convert a Stripe epoch-seconds timestamp to an ISO string, or null. */
export function epochToIso(seconds: number | null | undefined): string | null {
  if (seconds == null) return null;
  return new Date(seconds * 1000).toISOString();
}
