-- ============================================================================
-- 0027 — Lock pass_reports.verified (and passed) from learner tampering.
--
-- pass_reports has a FOR ALL owner RLS policy (user_id = auth.uid()), and the
-- `authenticated` role holds a TABLE-WIDE UPDATE grant, so a learner could PATCH
-- their own row to verified=true / passed=true via PostgREST and SPOOF the
-- north-star "verified pass rate" (the published honesty-moat metric). This is the
-- exact class of hole 0023/0024 closed for profiles.role.
--
-- A learner may still INSERT their self-reported outcome and edit non-trust fields,
-- but only the service role / a privileged DB role / an existing admin may change
-- `verified` or `passed` on an existing row. (The column-level revoke is a no-op
-- against the table-wide grant — see 0024 — so the TRIGGER is the real defense.)
-- ============================================================================

-- SECURITY DEFINER: use auth.role() (the request JWT), NOT current_user (always the
-- definer 'postgres' here). null = direct DB role (SQL editor / migration) -> allow;
-- 'service_role' = the app admin client -> allow; an existing admin -> allow;
-- 'authenticated' / 'anon' (a normal app user via PostgREST) -> BLOCK.
create or replace function public.prevent_pass_report_trust_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.verified is distinct from old.verified
     or new.passed is distinct from old.passed then
    if auth.role() is null
       or auth.role() = 'service_role'
       or public.is_admin(auth.uid()) then
      return new;
    end if;
    raise exception 'pass_reports.verified/passed may only be changed by an administrator';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_pass_report_trust_change on public.pass_reports;
create trigger trg_prevent_pass_report_trust_change
  before update on public.pass_reports
  for each row execute function public.prevent_pass_report_trust_change();
