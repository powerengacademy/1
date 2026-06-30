import { describe, expect, it } from 'vitest';
import { PRICE_KEYS } from '@/contracts';
import {
  mapStripeStatus,
  isHandledEvent,
  subscriptionUpsertFromStripe,
  enrollmentGrantFromCheckout,
  epochToIso,
  type ParsedStripeSubscription,
} from '../webhook-logic';

const USER = '11111111-1111-1111-1111-111111111111';
const COURSE = '22222222-2222-2222-2222-222222222222';

describe('mapStripeStatus', () => {
  it('maps known statuses 1:1', () => {
    expect(mapStripeStatus('active')).toBe('active');
    expect(mapStripeStatus('trialing')).toBe('trialing');
    expect(mapStripeStatus('canceled')).toBe('canceled');
    expect(mapStripeStatus('past_due')).toBe('past_due');
  });
  it('falls back to incomplete on an unknown status', () => {
    expect(mapStripeStatus('something_new')).toBe('incomplete');
  });
});

describe('isHandledEvent', () => {
  it('recognizes the events we act on', () => {
    expect(isHandledEvent('checkout.session.completed')).toBe(true);
    expect(isHandledEvent('customer.subscription.updated')).toBe(true);
    // Refund + chargeback are handled (revoke the matching access).
    expect(isHandledEvent('charge.refunded')).toBe(true);
    expect(isHandledEvent('charge.dispute.created')).toBe(true);
  });
  it('ignores everything else', () => {
    expect(isHandledEvent('invoice.paid')).toBe(false);
    expect(isHandledEvent('payment_intent.succeeded')).toBe(false);
  });
});

describe('epochToIso', () => {
  it('converts seconds to an ISO string', () => {
    expect(epochToIso(0)).toBe('1970-01-01T00:00:00.000Z');
  });
  it('returns null for nullish', () => {
    expect(epochToIso(null)).toBeNull();
    expect(epochToIso(undefined)).toBeNull();
  });
});

function parsedSub(partial: Partial<ParsedStripeSubscription> = {}): ParsedStripeSubscription {
  return {
    id: 'sub_123',
    customer: 'cus_123',
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: 1_700_000_000,
    priceKey: PRICE_KEYS.PRACTICE_MONTHLY,
    priceId: 'price_abc',
    userId: USER,
    courseId: null,
    paperId: null,
    ...partial,
  };
}

describe('subscriptionUpsertFromStripe', () => {
  it('builds a tier-mapped upsert from a parsed subscription', () => {
    const upsert = subscriptionUpsertFromStripe(parsedSub());
    expect(upsert).not.toBeNull();
    expect(upsert!.tier).toBe('practice');
    expect(upsert!.status).toBe('active');
    expect(upsert!.stripeSubscriptionId).toBe('sub_123');
    expect(upsert!.currentPeriodEnd).toBe(epochToIso(1_700_000_000));
  });

  it('returns null when the subscription cannot be attributed to a user', () => {
    expect(subscriptionUpsertFromStripe(parsedSub({ userId: null }))).toBeNull();
  });

  it('maps corporate seat price keys to the corporate tier', () => {
    const upsert = subscriptionUpsertFromStripe(
      parsedSub({ priceKey: PRICE_KEYS.CORPORATE_SEAT }),
    );
    expect(upsert!.tier).toBe('corporate');
  });
});

describe('enrollmentGrantFromCheckout', () => {
  it('grants a whole-class enrollment (Class Pass) with no paper scope', () => {
    const grant = enrollmentGrantFromCheckout({
      userId: USER,
      courseId: COURSE,
      priceKey: PRICE_KEYS.CLASS_PASS_3RD,
    });
    expect(grant).toEqual({
      userId: USER,
      courseId: COURSE,
      paperId: null,
      source: 'level_pass',
      stripePaymentId: null,
    });
  });

  it('grants a paper-scoped enrollment for a Paper Pass', () => {
    const PAPER = '99999999-9999-9999-9999-999999999999';
    const grant = enrollmentGrantFromCheckout({
      userId: USER,
      courseId: COURSE,
      paperId: PAPER,
      priceKey: PRICE_KEYS.PAPER_PASS_3RD,
    });
    expect(grant).toEqual({
      userId: USER,
      courseId: COURSE,
      paperId: PAPER,
      source: 'level_pass',
      stripePaymentId: null,
    });
  });

  it('FAILS CLOSED: a Paper Pass key with no resolved paper grants nothing', () => {
    const grant = enrollmentGrantFromCheckout({
      userId: USER,
      courseId: COURSE,
      priceKey: PRICE_KEYS.PAPER_PASS_4TH,
      // paperId intentionally missing
    });
    expect(grant).toBeNull();
  });

  it('threads the Stripe payment id through for refund revocation', () => {
    const grant = enrollmentGrantFromCheckout({
      userId: USER,
      courseId: COURSE,
      paperId: '99999999-9999-9999-9999-999999999999',
      priceKey: PRICE_KEYS.PAPER_PASS_3RD,
      stripePaymentId: 'pi_test_123',
    });
    expect(grant?.stripePaymentId).toBe('pi_test_123');
  });

  it('returns null for subscription checkouts (granted via tier, not enrollment)', () => {
    expect(
      enrollmentGrantFromCheckout({
        userId: USER,
        courseId: COURSE,
        priceKey: PRICE_KEYS.PRACTICE_MONTHLY,
      }),
    ).toBeNull();
  });

  it('returns null when a level pass is missing its courseId', () => {
    expect(
      enrollmentGrantFromCheckout({ userId: USER, courseId: null, priceKey: PRICE_KEYS.CLASS_PASS_3RD }),
    ).toBeNull();
  });
});
