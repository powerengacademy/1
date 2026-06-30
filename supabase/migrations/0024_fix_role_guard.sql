-- ============================================================================
-- 0024 — Fix the 0023 role guard.
--
-- Two corrections found when verifying 0023 against the live DB:
--   (a) the column-level `revoke update (role)` is a no-op because the
--       `authenticated` role holds a TABLE-WIDE update grant on profiles, so the
--       guard TRIGGER (not the revoke) is the real defense — make it robust.
--   (b) the 0023 trigger only allowed auth.role()='service_role' or an existing
--       admin, so it would ALSO block legitimate admin provisioning from the
--       Supabase SQL editor / a migration (which run as the `postgres` DB role,
--       where auth.role() is null) — the founder could never mint the first
--       admin. Allow privileged DB roles too.
--
-- Net: a normal authenticated user STILL cannot change profiles.role (self-promo
-- is blocked); the service role, the postgres/supabase admin roles, and existing
-- admins can. The ineffective column revoke is intentionally not relied upon.
-- ============================================================================

-- IMPORTANT: do NOT use current_user here — this is SECURITY DEFINER, so
-- current_user is always the function owner ('postgres'), which would make the
-- guard pass for everyone. auth.role() reflects the REQUEST's JWT instead and is
-- unaffected by the definer context:
--   'authenticated' / 'anon' = a normal app user via PostgREST  → BLOCK
--   null                     = a direct DB connection (SQL editor / migration / psql) → allow
--   'service_role'           = the app's service-role admin client → allow
-- plus any existing admin (is_admin).
create or replace function public.prevent_role_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.role() is null
       or auth.role() = 'service_role'
       or public.is_admin(auth.uid()) then
      return new;
    end if;
    raise exception 'profiles.role is not user-modifiable';
  end if;
  return new;
end;
$$;

-- Trigger already exists from 0023; create or replace above updates the function
-- it calls, so no trigger re-creation is needed.
