-- ============================================================================
-- 0022 — Account integrity: device/session tracking + sharing/fraud detection.
--
-- Founder requirement (2026-06-28): prevent account sharing + data theft with a
-- HARD launch gate based on device, IP, and location — plus a warning/appeal
-- screen when the system trips. (MAC address is NOT obtainable in a browser, so
-- the device identity is a server-set httpOnly cookie, hashed here.)
--
--   user_sessions  — one row per (user, device); records IP, coarse geo (country/
--                    region from the proxy), user agent, and last-seen. The basis
--                    for "how many distinct devices/locations is this account
--                    used from".
--   account_flags  — integrity findings. severity 'block' = an active HOLD that
--                    pauses the account until the learner self-clears ("this was
--                    me") or the founder reviews it. 'warn'/'info' are logged for
--                    the founder dashboard but do not pause access.
--
-- All writes are service-role (the detector + admin). Users may READ their own
-- (so the hold screen can show why). Conservative, founder-tunable thresholds
-- live in src/lib/security/account-integrity.ts.
-- ============================================================================

create table public.user_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  device_hash   text not null,            -- sha256 of the httpOnly device cookie
  ip            text,
  country       text,
  region        text,
  user_agent    text,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  revoked       boolean not null default false
);
create index user_sessions_user_idx on public.user_sessions (user_id, last_seen_at desc);
create unique index user_sessions_user_device_uniq on public.user_sessions (user_id, device_hash);

create table public.account_flags (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  type          text not null,            -- concurrent_devices | many_locations | manual
  severity      text not null,            -- info | warn | block
  detail        jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  resolved_by   text                      -- self | admin
);
create index account_flags_user_idx on public.account_flags (user_id, resolved_at);
-- Fast "does this user have an open hold?" lookup (the app-shell check).
create index account_flags_open_block_idx on public.account_flags (user_id)
  where resolved_at is null and severity = 'block';

-- RLS: read-your-own (+ admin); every WRITE is service-role (the detector + the
-- self-clear/admin actions use the service-role client), so no client write policy.
alter table public.user_sessions enable row level security;
create policy user_sessions_select_own on public.user_sessions
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

alter table public.account_flags enable row level security;
create policy account_flags_select_own on public.account_flags
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
