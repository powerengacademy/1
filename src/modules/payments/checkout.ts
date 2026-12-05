import 'server-only';
import type Stripe from 'stripe';
import { getStripe } from './stripe';
import {
  checkoutModeForPriceKey,
  isRecurringPriceKey,
  PRICE_KEY_TO_TIER,
  type PriceKey,
} from './pricing';
import { PRICES_CAD, PRICE_KEYS } from '@/contracts';

/**
 * @module modules/payments/checkout
 * Creates Stripe Checkout Sessions. Server-only; the SDK is obtained lazily via
 * getStripe() so the build never needs keys. Real Stripe price IDs are resolved
 * from our stable price KEYS (lookup_keys) at request time — keeping our code
 * decoupled from environment-specific price ids.
 */

export interface CreateCheckoutInput {
  userId: string;
  /** The plan to buy, addressed by its stable lookup key. */
  priceKey: PriceKey;
  /** Required for a one-time pass (which course); ignored for subscriptions. */
  courseId?: string | null;
  /**
   * For a Paper Pass: the resolved papers.id this purchase grants. Null/omitted
   * = a whole-class Class Pass. Stamped into metadata so fulfillment can scope
   * the enrollment to exactly this paper.
   */
  paperId?: string | null;
  /** Existing Stripe customer to attach, if known. */
  stripeCustomerId?: string | null;
  /** Absolute URLs to return to. */
  successUrl: string;
  cancelUrl: string;
  /** Optional prefilled email for a new customer. */
  customerEmail?: string | null;
  /**
   * Validated promo code string. When supplied, we look up a matching Stripe
   * Promotion Code and apply it via `discounts`. If no matching Stripe promo
   * code is found, we fall back to `allow_promotion_codes: true` so the learner
   * can still enter it in Stripe's hosted checkout.
   */
  promoCode?: string | null;
  /** The Terms version the user agreed to at checkout — recorded into Stripe metadata. */
  acceptedTermsVersion?: string | null;
  /**
   * Question Bank → Academy upgrade credit in CAD (already computed + capped server-side
   * from the learner's paid bank invoices). Applied as a single-use Stripe coupon and
   * takes precedence over a promo code (Checkout accepts one discount).
   */
  bankCreditCad?: number;
}

export class CheckoutValidationError extends Error {}

/** Expected CAD amounts (from PRICES_CAD, the single source of truth) per price key — the
 *  live Stripe Price MUST match, so a mis-set or stale dashboard price can never charge a
 *  wrong amount. CORPORATE_SEAT is a custom quote and is intentionally absent (no assert). */
const EXPECTED_CAD: Partial<Record<PriceKey, number>> = {
  [PRICE_KEYS.PRACTICE_QUARTERLY]: PRICES_CAD.PRACTICE_QUARTERLY,
  [PRICE_KEYS.PAPER_PASS_4TH]: PRICES_CAD.PAPER_PASS['4th'],
  [PRICE_KEYS.PAPER_PASS_3RD]: PRICES_CAD.PAPER_PASS['3rd'],
  [PRICE_KEYS.CLASS_PASS_4TH]: PRICES_CAD.LEVEL_PASS['4th'],
  [PRICE_KEYS.CLASS_PASS_3RD]: PRICES_CAD.LEVEL_PASS['3rd'],
  [PRICE_KEYS.PRACTICE_MONTHLY]: PRICES_CAD.PRACTICE_MONTHLY,
  [PRICE_KEYS.ALL_ACCESS_MONTHLY]: PRICES_CAD.ALL_ACCESS_MONTHLY,
};

/**
 * Resolve the active Stripe Price for a lookup key. Throws if no price is configured OR if
 * the live price amount/currency does not match PRICES_CAD — so the charge can never silently
 * diverge from what we display.
 */
async function resolvePrice(stripe: Stripe, priceKey: PriceKey): Promise<Stripe.Price> {
  const prices = await stripe.prices.list({
    lookup_keys: [priceKey],
    active: true,
    limit: 1,
  });
  const price = prices.data[0];
  if (!price) {
    throw new CheckoutValidationError(
      `No active Stripe price found for lookup key "${priceKey}". ` +
        'Create the price in Stripe and set its lookup_key.',
    );
  }
  const expected = EXPECTED_CAD[priceKey];
  if (
    expected !== undefined &&
    (price.unit_amount !== Math.round(expected * 100) ||
      (price.currency ?? '').toLowerCase() !== 'cad')
  ) {
    throw new CheckoutValidationError(
      `Stripe price for "${priceKey}" is ${price.unit_amount} ${price.currency}, expected ` +
        `${Math.round(expected * 100)} cad (PRICES_CAD). Refusing to charge a mismatched amount.`,
    );
  }
  return price;
}

/**
 * Create a Checkout Session and return its hosted URL. Validates that a Level
 * Pass purchase names a course (the webhook needs it to grant the enrollment).
 */
export async function createCheckoutSession(
  input: CreateCheckoutInput,
): Promise<{ id: string; url: string }> {
  if (!(input.priceKey in PRICE_KEY_TO_TIER)) {
    throw new CheckoutValidationError(`Unknown price key: ${input.priceKey}`);
  }
  const isLevelPass = !isRecurringPriceKey(input.priceKey);
  if (isLevelPass && !input.courseId) {
    throw new CheckoutValidationError('A Level Pass purchase requires a courseId.');
  }

  const stripe = getStripe();
  const price = await resolvePrice(stripe, input.priceKey);
  const mode = checkoutModeForPriceKey(input.priceKey);

  // Metadata is the bridge to fulfillment: the webhook reads these to attribute
  // the subscription/enrollment to the right user + course.
  const metadata: Record<string, string> = {
    userId: input.userId,
    priceKey: input.priceKey,
  };
  if (input.courseId) metadata.courseId = input.courseId;
  if (input.paperId) metadata.paperId = input.paperId;
  // Record the clickwrap consent with the payment itself — durable, timestamped evidence in
  // Stripe that this exact purchase agreed to the Terms (the route fails closed without it).
  metadata.termsAcceptedVersion = input.acceptedTermsVersion ?? 'unspecified';
  metadata.termsAcceptedAt = new Date().toISOString();

  // Question Bank → Academy credit: a single-use, amount-off coupon minted for this
  // session only. It wins over a promo code because Checkout accepts one discount.
  let creditCouponId: string | null = null;
  const creditCents = Math.round(Math.max(0, input.bankCreditCad ?? 0) * 100);
  if (creditCents > 0 && mode === 'payment') {
    const coupon = await stripe.coupons.create({
      amount_off: Math.min(creditCents, price.unit_amount ?? creditCents),
      currency: 'cad',
      duration: 'once',
      max_redemptions: 1,
      name: 'Question Bank credit',
      metadata: { userId: input.userId, kind: 'bank_upgrade_credit' },
    });
    creditCouponId = coupon.id;
    metadata.bankCreditCad = String(creditCents / 100);
  }

  // Resolve a Stripe Promotion Code when one was validated server-side.
  let stripePromoCodeId: string | null = null;
  if (input.promoCode && !creditCouponId) {
    const promoCodes = await stripe.promotionCodes.list({
      code: input.promoCode,
      active: true,
      limit: 1,
    });
    stripePromoCodeId = promoCodes.data[0]?.id ?? null;
  }

  const params: Stripe.Checkout.SessionCreateParams = {
    mode,
    line_items: [{ price: price.id, quantity: 1 }],
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    client_reference_id: input.userId,
    metadata,
    // When we resolved a Stripe promo code, apply it via discounts (mutually
    // exclusive with allow_promotion_codes). Otherwise let Stripe's native code
    // field handle it so the learner can still apply a code in checkout.
    ...(creditCouponId
      ? { discounts: [{ coupon: creditCouponId }] }
      : stripePromoCodeId
        ? { discounts: [{ promotion_code: stripePromoCodeId }] }
        : { allow_promotion_codes: true }),
  };

  if (input.stripeCustomerId) {
    params.customer = input.stripeCustomerId;
  } else if (input.customerEmail) {
    params.customer_email = input.customerEmail;
  }

  // Propagate metadata onto the created subscription so subscription.* events
  // (which don't carry checkout metadata) can still attribute to the user.
  if (mode === 'subscription') {
    params.subscription_data = { metadata };
  } else {
    params.payment_intent_data = { metadata };
  }

  const session = await stripe.checkout.sessions.create(params);
  if (!session.url) {
    throw new Error('Stripe did not return a Checkout URL.');
  }
  return { id: session.id, url: session.url };
}
