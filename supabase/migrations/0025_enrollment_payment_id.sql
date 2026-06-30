-- ============================================================================
-- 0025 — Persist the Stripe payment id on one-time enrollments so a refund or
-- chargeback can REVOKE the matching access.
--
-- Found by the security review: a one-time Paper/Class Pass was granted with
-- active=true and no link back to the payment, so a buyer could take the 14-day
-- refund (or file a chargeback) and keep the library forever — the webhook never
-- handled charge.refunded and couldn't map a refunded charge to its enrollment.
-- This adds the link; the webhook now deactivates on charge.refunded /
-- charge.dispute.created.
-- ============================================================================

alter table public.enrollments
  add column if not exists stripe_payment_id text;

create index if not exists enrollments_stripe_payment_idx
  on public.enrollments (stripe_payment_id);
