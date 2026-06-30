-- ============================================================================
-- 0015 — Motivation system: per-user fields that power the FirstBeginMoment
-- overlay, the MotivatorCard engine (dedup), and the ReturnGreeting away-
-- duration banner. ADDITIVE ONLY — no existing column or migration is altered.
-- Inherits existing RLS policies (profiles: own row read/write).
-- ============================================================================

alter table public.profiles
  add column if not exists first_lesson_begun      boolean     not null default false,
  add column if not exists motivator_moments_shown jsonb       not null default '[]',
  add column if not exists last_seen_at            timestamptz;

comment on column public.profiles.first_lesson_begun is
  'Set true on first lesson entry — gates the FirstBeginMoment overlay (fires once).';
comment on column public.profiles.motivator_moments_shown is
  'JSON array of moment-type strings already shown; prevents repeat motivator cards per user.';
comment on column public.profiles.last_seen_at is
  'Updated on each dashboard visit; drives the ReturnGreeting away-duration computation.';
