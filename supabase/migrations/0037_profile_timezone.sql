-- 0037_profile_timezone.sql
-- Per-user IANA timezone for day-boundary math (streaks, study_days, SRS "due
-- today", daily targets). Captured client-side from
-- Intl.DateTimeFormat().resolvedOptions().timeZone and validated server-side
-- (src/lib/dates.ts isValidTimeZone) before it is stored. NULL means "not yet
-- synced" — the server then falls back to UTC, which preserves the
-- pre-timezone behavior exactly.

alter table public.profiles
  add column if not exists timezone text;

comment on column public.profiles.timezone is
  'Validated IANA timezone (e.g. America/Toronto) synced from the learner''s device; NULL = not yet synced (server falls back to UTC day boundaries).';
