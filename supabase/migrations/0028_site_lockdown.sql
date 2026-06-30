-- ============================================================================
-- 0028 — Site lockdown / emergency stop.
--
-- A single-row settings table the admin can flip to take the public site offline
-- instantly (no redeploy). The middleware reads it (cached) and serves a
-- maintenance/lock page to everyone except admins (who can always reach /login +
-- /admin to restore) and visitors who enter the optional bypass password.
--
-- SECURITY: the table is NOT publicly readable (it holds the bypass password
-- hash). The middleware reads ONLY the safe fields via a SECURITY DEFINER
-- function; the unlock route reads the hash via the service role. Writes are
-- service-role only (the admin action), so a learner can never lift the lock.
-- ============================================================================

create table if not exists public.site_settings (
  id boolean primary key default true,
  -- false = public site is LOCKED (maintenance/password wall).
  public_access boolean not null default true,
  -- shown on the lock page.
  maintenance_message text,
  -- sha256 hex of the optional bypass password (null = hard maintenance, no wall).
  bypass_password_hash text,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  -- enforce the singleton: only ever one row, id = true.
  constraint site_settings_singleton check (id = true)
);

insert into public.site_settings (id, public_access)
values (true, true)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;
-- No SELECT/INSERT/UPDATE policy => anon + authenticated cannot read or write the
-- raw row (which holds the bypass hash). The service role bypasses RLS for the
-- admin write + the unlock-route read; everyone else uses the function below.

-- Safe public status for the middleware: exposes ONLY whether the site is open,
-- the message, and whether a bypass password exists — never the hash.
create or replace function public.site_public_status()
returns table (public_access boolean, maintenance_message text, has_bypass boolean)
language sql
security definer
set search_path = public
stable
as $$
  select s.public_access, s.maintenance_message, (s.bypass_password_hash is not null)
  from public.site_settings s
  where s.id = true
$$;

grant execute on function public.site_public_status() to anon, authenticated;
