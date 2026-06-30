import { NextResponse, type NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { getStripe, isWebhookConfigured } from '@/modules/payments/stripe';
import { serverEnv } from '@/lib/env.server';
import {
  enrollmentGrantFromCheckout,
  isHandledEvent,
  subscriptionUpsertFromStripe,
  type ParsedStripeSubscription,
} from '@/modules/payments/webhook-logic';
import {
  applyEnrollmentGrant,
  applyPracticeFocus,
  applyPracticePaperSwitch,
  applySubscriptionUpsert,
  revokeEnrollmentsByPayment,
  revokeSubscriptionByCustomer,
} from '@/modules/payments/fulfillment';
import { captureServerEvent } from '@/lib/analytics/capture';
import { PRICE_KEYS } from '@/contracts';

/**
 * POST /api/stripe/webhook — verify the Stripe signature, then fulfill the
 * order: upsert subscriptions and grant Level Pass enrollments via the admin
 * client. Requires the RAW request body for signature verification. Stripe is
 * touched lazily; returns 503 (so Stripe retries) when unconfigured.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Extract the price lookup_key + id from a subscription's first item. */
function readPrice(sub: Stripe.Subscription): { priceKey: string | null; priceId: string | null } {
  const item = sub.items.data[0];
  const price = item?.price;
  return {
    priceKey: price?.lookup_key ?? null,
    priceId: price?.id ?? null,
  };
}

function customerId(c: Stripe.Subscription['customer']): string | null {
  if (!c) return null;
  return typeof c === 'string' ? c : c.id;
}

/** A Stripe payment_intent reference is either an id string or an expanded object. */
function paymentIntentId(pi: string | { id: string } | null | undefined): string | null {
  if (!pi) return null;
  return typeof pi === 'string' ? pi : pi.id;
}

function parseSubscription(sub: Stripe.Subscription): ParsedStripeSubscription {
  const { priceKey, priceId } = readPrice(sub);
  return {
    id: sub.id,
    customer: customerId(sub.customer),
    status: sub.status,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: sub.current_period_end,
    priceKey,
    priceId,
    userId: sub.metadata?.userId ?? null,
    courseId: sub.metadata?.courseId ?? null,
    paperId: sub.metadata?.paperId ?? null,
  };
}

export async function POST(req: NextRequest) {
  if (!isWebhookConfigured()) {
    // 503 -> Stripe will retry once the secret is set, rather than dropping the event.
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 503 });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header.' }, { status: 400 });
  }

  const rawBody = await req.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, serverEnv.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'invalid signature';
    return NextResponse.json({ error: `Webhook signature failed: ${message}` }, { status: 400 });
  }

  if (!isHandledEvent(event.type)) {
    // Acknowledge so Stripe stops retrying events we deliberately ignore.
    return NextResponse.json({ received: true, ignored: event.type });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        // Grant access ONLY once funds are captured. Instant cards arrive as 'paid';
        // a 100%-off promo is 'no_payment_required'; a delayed/async method completes
        // 'unpaid' here and clears later via checkout.session.async_payment_succeeded.
        if (
          session.payment_status === 'paid' ||
          session.payment_status === 'no_payment_required'
        ) {
          const grant = enrollmentGrantFromCheckout({
            userId: session.metadata?.userId,
            courseId: session.metadata?.courseId,
            paperId: session.metadata?.paperId,
            priceKey: session.metadata?.priceKey,
            stripePaymentId: paymentIntentId(session.payment_intent),
          });
          if (grant) await applyEnrollmentGrant(grant);
          // Practice subscription is PER-PAPER: scope the learner's focus to the paper
          // they bought (it grants via tier, not an enrollment, so it's handled here).
          if (
            session.metadata?.priceKey === PRICE_KEYS.PRACTICE_MONTHLY &&
            session.metadata?.userId &&
            session.metadata?.courseId &&
            session.metadata?.paperId
          ) {
            await applyPracticeFocus({
              userId: session.metadata.userId,
              courseId: session.metadata.courseId,
              paperId: session.metadata.paperId,
            });
          }
          // Practice paper SWITCH ($49 one-time): re-point the subscription's bound paper.
          if (
            session.metadata?.priceKey === PRICE_KEYS.PRACTICE_PAPER_SWITCH &&
            session.metadata?.userId &&
            session.metadata?.courseId &&
            session.metadata?.paperId
          ) {
            await applyPracticePaperSwitch({
              userId: session.metadata.userId,
              courseId: session.metadata.courseId,
              paperId: session.metadata.paperId,
            });
          }
        }
        await captureServerEvent({
          event: 'checkout_succeeded',
          userId: session.metadata?.userId ?? null,
          props: {
            priceKey: session.metadata?.priceKey ?? null,
            paperId: session.metadata?.paperId ?? null,
          },
        });
        break;
      }
      case 'checkout.session.async_payment_succeeded': {
        // Delayed-payment method (e.g. some bank-debit flows) cleared — fulfill now.
        const session = event.data.object as Stripe.Checkout.Session;
        const grant = enrollmentGrantFromCheckout({
          userId: session.metadata?.userId,
          courseId: session.metadata?.courseId,
          paperId: session.metadata?.paperId,
          priceKey: session.metadata?.priceKey,
          stripePaymentId: paymentIntentId(session.payment_intent),
        });
        if (grant) await applyEnrollmentGrant(grant);
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const upsert = subscriptionUpsertFromStripe(parseSubscription(sub));
        if (upsert) {
          // A deleted subscription is reported with its terminal status by Stripe.
          await applySubscriptionUpsert(upsert);
        } else {
          console.warn('[stripe/webhook] subscription event missing userId metadata', sub.id);
        }
        break;
      }
      case 'charge.refunded': {
        // Revoke ONLY on a FULL refund — charge.refunded fires on partial refunds too,
        // and a small partial refund must not strip the learner's entire Pass.
        const charge = event.data.object as Stripe.Charge;
        const fullyRefunded =
          charge.refunded === true ||
          (typeof charge.amount_refunded === 'number' &&
            typeof charge.amount === 'number' &&
            charge.amount > 0 &&
            charge.amount_refunded >= charge.amount);
        if (fullyRefunded) {
          // A subscription charge carries an invoice -> revoke the subscription; a one-time
          // Pass charge has no invoice -> revoke its enrollment by payment intent.
          if (charge.invoice && typeof charge.customer === 'string') {
            await revokeSubscriptionByCustomer(charge.customer);
          } else {
            const pi = paymentIntentId(charge.payment_intent as string | { id: string } | null);
            if (pi) await revokeEnrollmentsByPayment(pi);
          }
        }
        break;
      }
      case 'charge.dispute.created': {
        // A chargeback revokes the granted access immediately (risk decision).
        const dispute = event.data.object as Stripe.Dispute;
        const pi = paymentIntentId(dispute.payment_intent as string | { id: string } | null);
        if (pi) await revokeEnrollmentsByPayment(pi);
        break;
      }
    }
  } catch (err) {
    console.error('[stripe/webhook] fulfillment failed', event.type, err);
    // 500 -> Stripe retries; fulfillment is idempotent so retries are safe.
    return NextResponse.json({ error: 'Fulfillment failed.' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
