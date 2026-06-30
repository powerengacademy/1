-- ============================================================================
-- 0023 — CRITICAL: make profiles.role NOT user-writable (privilege escalation).
--
-- Found by adversarial security review (2026-06-28). `profiles_update_own`
-- (0012) lets a user UPDATE their own row, and Postgres's default column grants
-- let the `authenticated` role write EVERY column — including `role`. So any
-- signed-in user could call PostgREST directly with the public anon key + their
-- own JWT: `update profiles set role='admin' where id=<self>` — RLS allows it
-- (their own row). is_admin()/is_staff() read profiles.role, so this self-promo
-- cascaded into: read every user's session IP/geo + integrity flags + pass
-- reports + all profiles, the entire unverified question bank + RAG KB, and
-- staff write on the catalog. This nullified the whole RLS backbone.
--
-- Defense in depth: (1) revoke column UPDATE on role from the client roles;
-- (2) a guard trigger that rejects any role change not made by the service role
-- or an existing admin, so a future stray GRANT can't reopen the hole.
-- ============================================================================

-- 1. The primary fix: the client roles may never write the role column.
revoke update (role) on public.profiles from anon, authenticated;

-- 2. Belt-and-braces: reject role changes from anyone but service_role / an admin.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.role() = 'service_role' or public.is_admin(auth.uid()) then
      return new;
    end if;
    raise exception 'profiles.role is not user-modifiable';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- 3. Audit safety: anyone NOT provisioned by the service role should be a student.
--    (No-op if your data is already clean; never downgrades a legitimately-set
--    admin because this only runs once at migration time — review before relying.)
-- update public.profiles set role = 'student' where role <> 'student';  -- uncomment after auditing
