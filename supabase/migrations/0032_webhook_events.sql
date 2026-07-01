-- ============================================================================
-- 0032 — Money-path hardening: Stripe webhook idempotency + monotonicity.
--
-- Audit finding P0-1: fulfillment was idempotent-by-natural-key but NOT
-- monotonic and had NO event-id dedup. Because Stripe legitimately RETRIES and
-- RE-DELIVERS events out of order, a normal redelivery could:
--   * resurrect a canceled subscription (a stale subscription.updated(active)
--     retry landing after subscription.deleted), or
--   * re-activate a refunded/charged-back enrollment (a replayed
--     checkout.session.completed after revokeEnrollmentsByPayment).
--
-- Two defenses, applied together (belt and suspenders):
--   (a) webhook_events — one row per PROCESSED Stripe event id. The route claims
--       the id up front and short-circuits any redelivery, so each event is
--       fulfilled at most once. Kills the replay-after-refund reactivation.
--   (b) last_event_at — the Stripe event.created (unix seconds) of the last
--       event that wrote each subscriptions/enrollments row. Fulfillment refuses
--       to apply an OLDER event over a NEWER state. Kills the out-of-order
--       resurrection where a delayed retry of a different event lands late.
-- ============================================================================

-- (a) Processed-event ledger. Service-role only (the webhook route uses the
--     admin client). RLS on with no policies + explicit revoke = no client
--     can read or write it, and Stripe event ids never leak.
create table if not exists public.webhook_events (
  event_id     text primary key,
  event_type   text,
  processed_at timestamptz not null default now()
);

alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;

comment on table public.webhook_events is
  'Idempotency ledger: one row per fulfilled Stripe event id. The webhook route '
  'claims the id before fulfillment and short-circuits redeliveries so every '
  'event is processed at most once (audit P0-1). Service-role only.';

-- (b) Monotonicity guards. bigint holds the Stripe event.created unix timestamp
--     (seconds). Nullable so existing rows and non-Stripe writes are unaffected;
--     fulfillment only skips a write when a STORED value is strictly newer than
--     the incoming event.
alter table public.subscriptions add column if not exists last_event_at bigint;
alter table public.enrollments   add column if not exists last_event_at bigint;

comment on column public.subscriptions.last_event_at is
  'Stripe event.created (unix s) of the last event applied to this row. '
  'Fulfillment refuses to apply an older event over it (audit P0-1 monotonicity).';
comment on column public.enrollments.last_event_at is
  'Stripe event.created (unix s) of the last event applied to this row. '
  'Fulfillment refuses to apply an older event over it (audit P0-1 monotonicity).';
