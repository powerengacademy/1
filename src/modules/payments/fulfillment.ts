import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { computeAccessExpiry } from './access-lifecycle';
import type { EnrollmentGrant, SubscriptionUpsert } from './webhook-logic';
import type { ClassLevel } from '@/contracts';

/**
 * @module modules/payments/fulfillment
 * Server-only webhook fulfillment: applies the PURE-derived upserts/grants to
 * the DB via the service-role admin client (RLS-bypassing — only ever invoked
 * from the verified webhook route, never user-facing). Idempotent: keyed on
 * stripe_subscription_id / (user_id, course_id) so Stripe redeliveries are safe.
 */

/**
 * Upsert a subscription row from a verified webhook event.
 *
 * `eventCreatedAt` is the Stripe event.created (unix seconds). It powers the
 * monotonicity guard (audit P0-1): an OLDER event must never overwrite a NEWER
 * state, so a delayed retry of subscription.updated(active) that lands after
 * subscription.deleted can't resurrect a canceled subscription.
 */
export async function applySubscriptionUpsert(
  upsert: SubscriptionUpsert,
  eventCreatedAt?: number,
): Promise<void> {
  const admin = createAdminClient();

  const payload = {
    user_id: upsert.userId,
    tier: upsert.tier,
    status: upsert.status,
    stripe_customer_id: upsert.stripeCustomerId,
    stripe_subscription_id: upsert.stripeSubscriptionId,
    price_id: upsert.priceId,
    current_period_end: upsert.currentPeriodEnd,
    cancel_at_period_end: upsert.cancelAtPeriodEnd,
    course_id: upsert.courseId,
    paper_id: upsert.paperId,
    last_event_at: eventCreatedAt ?? null,
    updated_at: new Date().toISOString(),
  };

  // Prefer keying on the Stripe subscription id; on conflict update in place.
  if (upsert.stripeSubscriptionId) {
    const { data: existing } = await admin
      .from('subscriptions')
      .select('id, tier, course_id, paper_id, last_event_at')
      .eq('stripe_subscription_id', upsert.stripeSubscriptionId)
      .maybeSingle();

    if (existing) {
      const ex = existing as {
        id: string;
        tier: string | null;
        course_id: string | null;
        paper_id: string | null;
        last_event_at: number | null;
      };
      // Monotonicity guard (audit P0-1): skip a stale/out-of-order event that is
      // older than the last one applied to this row. Stripe redelivers and can
      // reorder; without this a late retry flips a canceled sub back to active.
      if (eventCreatedAt != null && ex.last_event_at != null && eventCreatedAt < ex.last_event_at) {
        return;
      }
      // A paid $49 paper-switch updates this row's course_id/paper_id directly, but the
      // Stripe subscription's metadata still carries the ORIGINAL paper (the switch is a
      // one-time payment with no subscription.* event). So a later customer.subscription.*
      // event would re-derive the stale paper and REVERT the switch. The bound paper is
      // authoritative in the DB once set — preserve an existing practice scope rather than
      // clobbering it from stale metadata. (A null existing scope is still backfilled.)
      if (ex.tier === 'practice' && ex.paper_id) {
        payload.course_id = ex.course_id;
        payload.paper_id = ex.paper_id;
      }
      await admin.from('subscriptions').update(payload).eq('id', ex.id);
      return;
    }
  }
  await admin.from('subscriptions').insert(payload);
}

/**
 * Scope a Practice subscription to the paper it was bought for: set the learner's
 * target_class (resolved from the course) + target_paper. The Practice sub is PER-PAPER,
 * so this is what makes the bank, the simulator, and the free first lesson resolve to that
 * paper. Idempotent (a plain update); runs on the checkout.session.completed for a buy.
 */
export async function applyPracticeFocus(input: {
  userId: string;
  courseId: string;
  paperId: string;
}): Promise<void> {
  const admin = createAdminClient();
  const { data: course } = await admin
    .from('courses')
    .select('class_level')
    .eq('id', input.courseId)
    .maybeSingle();
  const classLevel = (course as { class_level: ClassLevel } | null)?.class_level ?? null;
  const update: { target_paper: string; target_class?: ClassLevel } = { target_paper: input.paperId };
  if (classLevel) update.target_class = classLevel;
  await admin.from('profiles').update(update).eq('id', input.userId);
}

/**
 * Re-point a Practice subscription to a different paper after a paid $49 switch. Updates the
 * ACCESS binding (subscriptions.course_id/paper_id — the switch is a one-time payment with
 * no subscription.* event of its own) AND the view focus (target_class/target_paper).
 */
export async function applyPracticePaperSwitch(input: {
  userId: string;
  courseId: string;
  paperId: string;
}): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from('subscriptions')
    .update({
      course_id: input.courseId,
      paper_id: input.paperId,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', input.userId)
    .eq('tier', 'practice')
    .in('status', ['active', 'trialing', 'past_due']);
  await applyPracticeFocus(input);
}

/**
 * Grant (or reactivate) an enrollment from a completed one-time checkout.
 * Idempotent on (user_id, course_id, paper_id) — a learner may own several
 * papers in a class (each a Paper Pass) plus possibly a whole-class Class Pass,
 * so the paper scope is part of the key.
 */
export async function applyEnrollmentGrant(
  grant: EnrollmentGrant,
  eventCreatedAt?: number,
): Promise<void> {
  const admin = createAdminClient();

  // Bound the access window (founder-confirmed model): 6 months, extended to
  // cover the exam date the learner gave at onboarding (so nobody is stranded
  // before their exam), capped at 9 months. A failed-result reopen refreshes it.
  const { data: prof } = await admin
    .from('profiles')
    .select('exam_date')
    .eq('id', grant.userId)
    .maybeSingle();
  const examDate = prof?.exam_date ? new Date(`${prof.exam_date}T00:00:00Z`) : null;
  const expiresAt = computeAccessExpiry(new Date(), examDate).toISOString();

  // Match the same scope: a Paper Pass row (paper_id = X) is distinct from a
  // whole-class row (paper_id is null). `.is('paper_id', null)` vs `.eq` selects
  // the right existing row so we never collide a paper grant with a class grant.
  let query = admin
    .from('enrollments')
    .select('id, last_event_at')
    .eq('user_id', grant.userId)
    .eq('course_id', grant.courseId);
  query = grant.paperId ? query.eq('paper_id', grant.paperId) : query.is('paper_id', null);
  const { data: existing } = await query.maybeSingle();

  if (existing) {
    const ex = existing as { id: string; last_event_at: number | null };
    // Monotonicity guard (audit P0-1): a replayed/older checkout event must not
    // re-activate an enrollment that a NEWER refund/dispute event deactivated.
    if (eventCreatedAt != null && ex.last_event_at != null && eventCreatedAt < ex.last_event_at) {
      return;
    }
    await admin
      .from('enrollments')
      .update({
        active: true,
        source: grant.source,
        expires_at: expiresAt,
        stripe_payment_id: grant.stripePaymentId,
        last_event_at: eventCreatedAt ?? ex.last_event_at,
      })
      .eq('id', ex.id);
    return;
  }

  await admin.from('enrollments').insert({
    user_id: grant.userId,
    course_id: grant.courseId,
    paper_id: grant.paperId,
    source: grant.source,
    active: true,
    expires_at: expiresAt,
    stripe_payment_id: grant.stripePaymentId,
    last_event_at: eventCreatedAt ?? null,
  });
}

/**
 * Revoke (deactivate) any one-time enrollment tied to a refunded/disputed Stripe
 * payment. Idempotent. Keyed on the stored payment_intent id so a refund or
 * chargeback removes exactly the access that payment granted — no more "refund
 * and keep the library forever".
 */
export async function revokeEnrollmentsByPayment(
  paymentIntentId: string,
  eventCreatedAt?: number,
): Promise<void> {
  if (!paymentIntentId) return;
  const admin = createAdminClient();
  // Stamp last_event_at so a later-arriving OLDER grant event can't re-activate
  // this enrollment via the monotonicity guard (audit P0-1). Refund/dispute
  // events always post AFTER the grant, so this is the newer event.
  await admin
    .from('enrollments')
    .update({ active: false, last_event_at: eventCreatedAt ?? null })
    .eq('stripe_payment_id', paymentIntentId);
}

/**
 * Revoke a SUBSCRIPTION's access on a refund/chargeback of its invoice charge (a subscription
 * charge carries an invoice; a one-time Pass charge does not, so the webhook routes only
 * subscription refunds here — no over-revocation of a separately-held Pass). Marks the
 * customer's live subscription(s) canceled so the resolver excludes them immediately; a later
 * customer.subscription.* event re-syncs the authoritative status (e.g. if the dispute is won).
 */
export async function revokeSubscriptionByCustomer(
  stripeCustomerId: string,
  eventCreatedAt?: number,
): Promise<void> {
  if (!stripeCustomerId) return;
  const admin = createAdminClient();
  // Stamp last_event_at so a stale subscription.updated(active) retry that is
  // OLDER than this revoke can't flip the row back to active (audit P0-1).
  await admin
    .from('subscriptions')
    .update({
      status: 'canceled',
      last_event_at: eventCreatedAt ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('stripe_customer_id', stripeCustomerId)
    .in('status', ['active', 'trialing', 'past_due']);
}

/**
 * Re-sync a learner's access window to their (newly confirmed) exam date. Each
 * active one-time enrollment's expires_at is recomputed from its own grant date
 * + the exam date (6-month floor, exam + grace, 9-month cap), so confirming a
 * real exam date extends access to cover it. Called when the exam date changes.
 */
export async function syncAccessWindowToExamDate(
  userId: string,
  examDate: string | null,
): Promise<void> {
  const admin = createAdminClient();
  const { data: enrollments } = await admin
    .from('enrollments')
    .select('id, granted_at')
    .eq('user_id', userId)
    .eq('active', true);
  if (!enrollments || enrollments.length === 0) return;

  const exam = examDate ? new Date(`${examDate}T00:00:00Z`) : null;
  for (const e of enrollments) {
    const grantedAt = e.granted_at ? new Date(e.granted_at) : new Date();
    const expiresAt = computeAccessExpiry(grantedAt, exam).toISOString();
    await admin.from('enrollments').update({ expires_at: expiresAt }).eq('id', e.id);
  }
}
