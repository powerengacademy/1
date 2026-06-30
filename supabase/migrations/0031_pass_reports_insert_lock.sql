-- ============================================================================
-- 0031 — Extend the pass_reports trust lock to INSERT (closes the spoof gap).
--
-- 0027 added a BEFORE UPDATE trigger so a learner cannot PATCH verified=true, but
-- the owner RLS policy is FOR ALL with a WITH CHECK that only asserts user_id, and
-- the `authenticated` role holds a table-wide INSERT grant. So a learner could still
-- INSERT a row with verified=true directly via PostgREST and inflate the north-star
-- "verified pass rate". This forces verified=false on any INSERT that is not made by
-- a direct DB role, the service role, or an existing admin.
--
-- `passed` stays user-settable on INSERT — it is the learner's self-report; only its
-- promotion to `verified` is privileged (and an UPDATE of passed/verified is already
-- locked by 0027).
-- ============================================================================

create or replace function public.force_pass_report_unverified_on_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- null = direct DB role (SQL editor / migration) -> allow; 'service_role' = app
  -- admin client -> allow; an existing admin -> allow. A normal app user
  -- (authenticated / anon via PostgREST) may NOT self-verify -> force it false.
  if auth.role() is null
     or auth.role() = 'service_role'
     or public.is_admin(auth.uid()) then
    return new;
  end if;
  new.verified := false;
  return new;
end;
$$;

drop trigger if exists trg_force_pass_report_unverified_on_insert on public.pass_reports;
create trigger trg_force_pass_report_unverified_on_insert
  before insert on public.pass_reports
  for each row execute function public.force_pass_report_unverified_on_insert();
