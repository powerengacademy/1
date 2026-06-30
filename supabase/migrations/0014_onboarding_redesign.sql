-- ============================================================================
-- 0013 — Onboarding redesign: capture first name, persona, and chosen study
-- pace on the profile, and richer segmentation context on email_subscribers
-- (the segmented lead list). ADDITIVE ONLY — no existing column/migration is
-- altered. Inherits the existing RLS policies (profiles: own row; email_
-- subscribers: insert-any / select-own), so no new policies are required.
--
-- See ONBOARDING_REDESIGN_NOTES.md for the review summary.
-- ============================================================================

-- ---- profiles: personalize the journey ----
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists persona    text,
  add column if not exists study_pace text;

comment on column public.profiles.first_name is
  'Low-friction first name captured at the aspiration-welcome step; used throughout onboarding.';
comment on column public.profiles.persona is
  'Onboarding persona: starting_out | leveling_up | retaking. Tailors motivational copy only.';
comment on column public.profiles.study_pace is
  'Committed study pace from the reveal: intense | sustainable. Honest pacing, never below the grind floor.';

-- ---- email_subscribers: segmented lead context ----
-- Captured at the pathway reveal BEFORE the paywall, so every finisher (incl.
-- non-buyers) lands on the list WITH the context that makes nurture useful.
alter table public.email_subscribers
  add column if not exists target_class         class_level,
  add column if not exists diagnostic_readiness int,
  add column if not exists target_date          date,
  add column if not exists study_pace           text,
  add column if not exists persona              text,
  add column if not exists stopped_at           text,
  add column if not exists consent              boolean not null default false;

comment on column public.email_subscribers.target_class is
  'Class the lead is targeting (from onboarding) — for segmented lifecycle email.';
comment on column public.email_subscribers.diagnostic_readiness is
  'Starting readiness 0-100 from the diagnostic at capture time.';
comment on column public.email_subscribers.target_date is
  'Learner-chosen (honest) target certification date.';
comment on column public.email_subscribers.study_pace is
  'Chosen pace at the reveal: intense | sustainable (null if not yet picked).';
comment on column public.email_subscribers.persona is
  'Onboarding persona for copy segmentation.';
comment on column public.email_subscribers.stopped_at is
  'Where the learner was when the email was captured: reveal | paywall.';
comment on column public.email_subscribers.consent is
  'CASL: explicit consent to receive value-first emails (with identity + unsubscribe).';
