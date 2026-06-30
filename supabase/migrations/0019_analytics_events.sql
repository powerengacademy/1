-- ============================================================================
-- 0019 — Owned-data analytics events. Powers the founder metrics dashboard
-- (funnel conversion, activation, retention, the north-star pass rate) WITHOUT
-- depending on a third-party analytics provider being configured. PostHog /
-- Plausible remain optional product/web layers on top.
--
-- Writes are server-side only (service role, which bypasses RLS) so events
-- cannot be spoofed from the client beyond the validated /api/analytics route.
-- Admins read for the dashboard; nobody else can read the stream.
-- ============================================================================

create table public.analytics_events (
  id         uuid primary key default gen_random_uuid(),
  -- Null for pre-auth funnel events (attributed by anon_id instead).
  user_id    uuid references public.profiles (id) on delete set null,
  -- Anonymous funnel/session id (a client-generated uuid) for pre-signup attribution.
  anon_id    text,
  event      text not null,
  props      jsonb not null default '{}',
  path       text,
  created_at timestamptz not null default now()
);

create index analytics_events_event_idx on public.analytics_events (event, created_at desc);
create index analytics_events_user_idx on public.analytics_events (user_id, created_at desc);
create index analytics_events_anon_idx on public.analytics_events (anon_id, created_at desc);

alter table public.analytics_events enable row level security;

-- Admins read the stream for the founder dashboard. All inserts are server-side
-- (service role bypasses RLS), so there is intentionally no client insert policy.
create policy analytics_events_admin_read on public.analytics_events
  for select to authenticated using (public.is_admin(auth.uid()));
