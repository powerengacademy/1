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
  cancelCoveredBankSubscriptions,
  revokeEnrollmentsByPayment,
  revokeSubscriptionByCustomer,
} from '@/modules/payments/fulfillment';
import { captureServerEvent } from '@/lib/analytics/capture';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { PRICE_KEYS } from '@/contracts';
import { isBankPriceKey } from '@/modules/payments/pricing';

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

  // Idempotency ledger (audit P0-1): short-circuit any event id already fulfilled.
  // Reprocessing is safe by construction (idempotent-by-key + the monotonicity
  // guard below), so this is a fast-path/safety-net rather than the sole defense:
  // on a transient fulfillment failure we intentionally do NOT record the id, so
  // Stripe's retry re-processes it. Only runs when the admin client is available
  // (production always is — see the boot assertion in env.server).
  const admin = isAdminConfigured() ? createAdminClient() : null;
  const eventCreatedAt = event.created; // Stripe event.created — unix seconds.
  if (admin) {
    const { data: seen } = await admin
      .from('webhook_events')
      .select('event_id')
      .eq('event_id', event.id)
      .maybeSingle();
    if (seen) {
      return NextResponse.json({ received: true, duplicate: true });
    }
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
          if (grant) {
            await applyEnrollmentGrant(grant, eventCreatedAt);
            // The Academy includes the bank: stop billing the bank it replaces.
            await cancelCoveredBankSubscriptions(grant);
          }
          // The Question Bank is PER-PAPER: scope the learner's focus to the paper
          // they bought (it grants via tier, not an enrollment, so it's handled here).
          if (
            isBankPriceKey(session.metadata?.priceKey) &&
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
        if (grant) {
          await applyEnrollmentGrant(grant, eventCreatedAt);
          await cancelCoveredBankSubscriptions(grant);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const upsert = subscriptionUpsertFromStripe(parseSubscription(sub));
        if (upsert) {
          // A deleted subscription is reported with its terminal status by Stripe.
          await applySubscriptionUpsert(upsert, eventCreatedAt);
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
            await revokeSubscriptionByCustomer(charge.customer, eventCreatedAt);
          } else {
            const pi = paymentIntentId(charge.payment_intent as string | { id: string } | null);
            if (pi) await revokeEnrollmentsByPayment(pi, eventCreatedAt);
          }
        }
        break;
      }
      case 'charge.dispute.created': {
        // A chargeback revokes the granted access immediately (risk decision).
        const dispute = event.data.object as Stripe.Dispute;
        const pi = paymentIntentId(dispute.payment_intent as string | { id: string } | null);
        if (pi) await revokeEnrollmentsByPayment(pi, eventCreatedAt);
        break;
      }
    }
  } catch (err) {
    console.error('[stripe/webhook] fulfillment failed', event.type, err);
    // 500 -> Stripe retries; fulfillment is idempotent + monotonic so retries are
    // safe. We deliberately did NOT record this event id, so the retry reprocesses.
    return NextResponse.json({ error: 'Fulfillment failed.' }, { status: 500 });
  }

  // Fulfillment succeeded — record the event id so redeliveries short-circuit.
  // Best-effort: a duplicate (23505) just means a concurrent delivery beat us to
  // it and the resulting state is identical; nothing to undo.
  if (admin) {
    await admin
      .from('webhook_events')
      .insert({ event_id: event.id, event_type: event.type });
  }

  return NextResponse.json({ received: true });
}
