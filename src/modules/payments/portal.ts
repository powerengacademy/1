import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import type { SubscriptionStatus, SubscriptionTier } from '@/contracts';
import { getStripe, isStripeConfigured } from './stripe';
import { PRICING_PLANS, type BillingInterval } from './pricing';
import { subscriptionIsEntitling } from './entitlements';

/**
 * @module modules/payments/portal
 * The Stripe Billing Portal path — the STANDARD, safe way for a learner to manage
 * or CANCEL their subscription. Stripe hosts the portal UI; we only mint a
 * short-lived session and redirect. This NEVER touches our entitlement
 * enforcement: cancellation flows back through the existing Stripe webhook, which
 * is the single source of truth for what a user can access. Nothing here grants
 * access or bypasses the paywall.
 *
 * Server-only; the SDK is obtained lazily via getStripe() so the build never
 * needs keys.
 */

type DbSubscription = Database['public']['Tables']['subscriptions']['Row'];

/**
 * Display-safe summary of the learner's most relevant subscription. Carries ONLY
 * fields the client may render — no Stripe ids, no secrets. Plan name + price are
 * derived from the tier via the pure pricing catalog (pricing.ts).
 */
export interface BillingSummary {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  /** Human plan name (e.g. "Practice Subscription"). */
  planName: string;
  /** Display price in CAD, or null when it has no list price (Teams / comp). */
  priceCad: number | null;
  /** Billing cadence for the price, or null. */
  interval: BillingInterval | null;
  /** Period end ISO (renewal / cancellation anchor), or null. */
  currentPeriodEnd: string | null;
  /** True when the plan is set to cancel at the end of the current period. */
  cancelAtPeriodEnd: boolean;
}

export interface BillingStatus {
  /** True when Stripe is configured (a portal session can be created). */
  configured: boolean;
  /** True when the user has a Stripe customer on file (a portal can be opened). */
  hasCustomer: boolean;
  /** True when the user holds any recurring subscription row (any status). */
  hasSubscription: boolean;
  /** The user's Stripe customer id, if known (server-only; not exposed to client). */
  stripeCustomerId: string | null;
  /** Display-safe summary of the active/most-relevant subscription, or null. */
  summary: BillingSummary | null;
}

/** Tier display-name fallbacks for tiers without a purchasable pricing plan. */
const TIER_LABEL: Record<SubscriptionTier, string> = {
  free: 'Free',
  practice: 'Practice Subscription',
  level_pass: 'Class Pass',
  all_access: 'Full access',
  corporate: 'Teams',
};

/**
 * Pick the subscription row to summarize: prefer a currently-entitling row
 * (trialing / active / past_due), else the most recently updated row so a
 * canceled/past plan still surfaces its real status. Most users have exactly one.
 */
function pickSummaryRow(rows: DbSubscription[]): DbSubscription | null {
  if (rows.length === 0) return null;
  const byRecency = (a: DbSubscription, b: DbSubscription): number =>
    Date.parse(b.updated_at) - Date.parse(a.updated_at);
  const entitling = rows.filter((r) =>
    subscriptionIsEntitling({ tier: r.tier, status: r.status, current_period_end: r.current_period_end }),
  );
  return [...(entitling.length > 0 ? entitling : rows)].sort(byRecency)[0] ?? null;
}

/** Map a subscription row to its display-safe summary (plan/price via pricing.ts). */
function summaryFromRow(row: DbSubscription, lookupKey: string | null = null): BillingSummary {
  // Prefer the exact plan via the Stripe price's lookup key (a tier can have two
  // plans: the bank is monthly OR a 3-month season). Fall back to the tier.
  const plan =
    (lookupKey ? PRICING_PLANS.find((p) => p.priceKey === lookupKey) : undefined) ??
    PRICING_PLANS.find((p) => p.tier === row.tier);
  return {
    tier: row.tier,
    status: row.status,
    planName: plan?.name ?? TIER_LABEL[row.tier],
    priceCad: plan?.priceCad ?? null,
    interval: plan?.interval ?? null,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
  };
}

/**
 * Read the signed-in user's billing status under RLS (their own subscriptions
 * only). Used by the account UI to decide whether to offer "Manage / cancel
 * subscription", to render the plan summary, and what empty state to show.
 * Read-only; one Stripe price lookup (to name the exact plan). Only display-safe
 * fields cross to the client.
 */
export async function getBillingStatus(): Promise<BillingStatus> {
  const base: BillingStatus = {
    configured: isStripeConfigured(),
    hasCustomer: false,
    hasSubscription: false,
    stripeCustomerId: null,
    summary: null,
  };
  const user = await getCachedUser();
  if (!user) return base;

  const supabase = createClient();
  // NOTE: filtered queries mis-infer to `never` under postgrest-js 2.108 for this
  // generated Database type (see modules/payments/data.ts) — fetch select('*') and
  // re-apply the generated Row type. The runtime payload IS the full row.
  const { data } = await supabase.from('subscriptions').select('*').eq('user_id', user.id);
  const rows = (data ?? []) as DbSubscription[];

  const withCustomer = rows.find((r) => r.stripe_customer_id);
  const summaryRow = pickSummaryRow(rows);
  return {
    ...base,
    hasSubscription: rows.length > 0,
    hasCustomer: Boolean(withCustomer),
    stripeCustomerId: withCustomer?.stripe_customer_id ?? null,
    summary: summaryRow ? summaryFromRow(summaryRow, await lookupKeyFor(summaryRow.price_id)) : null,
  };
}

/** The Stripe price's lookup key (which of a tier's plans this is); null if unknown. */
async function lookupKeyFor(priceId: string | null): Promise<string | null> {
  if (!priceId || !isStripeConfigured()) return null;
  try {
    const price = await getStripe().prices.retrieve(priceId);
    return price.lookup_key ?? null;
  } catch {
    return null;
  }
}

export class BillingPortalError extends Error {}

export interface CreatePortalInput {
  /** The Stripe customer to open the portal for. */
  customerId: string;
  /** Absolute URL to send the user back to when they leave the portal. */
  returnUrl: string;
}

/**
 * Create a Stripe Billing Portal session and return its hosted URL. The portal
 * lets the customer view invoices, update payment methods, and CANCEL — Stripe
 * hosts all of it. Cancellation is reflected in our app only when Stripe sends the
 * resulting webhook, so this is safe by construction. Throws BillingPortalError if
 * Stripe is not configured.
 */
export async function createBillingPortalSession(
  input: CreatePortalInput,
): Promise<{ url: string }> {
  if (!isStripeConfigured()) {
    throw new BillingPortalError('Stripe is not configured.');
  }
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: input.customerId,
    return_url: input.returnUrl,
  });
  if (!session.url) {
    throw new Error('Stripe did not return a Billing Portal URL.');
  }
  return { url: session.url };
}
