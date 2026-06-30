-- ============================================================================
-- 0030 — Practice scope must be present (fail closed).
--
-- 0029's has_practice_access treated a NULL course_id/paper_id as "whole course"
-- (and NULL + NULL as the ENTIRE cross-class verified bank). The Practice
-- subscription is sold PER PAPER ($149/mo, $49 to switch) — there is no
-- whole-class practice product — so a null scope is an anomaly (a legacy or
-- out-of-band row), and a null-scope row reading the whole bank is a fail-OPEN.
--
-- This requires a practice subscription to carry a concrete course AND paper to
-- grant any topic. A null scope now grants NOTHING. Mirrors the app layer, where
-- hasAnyAccess + resolveAccess also now require a resolved practiceScope.
--
-- NOTE: any existing practice row with a null scope (pre-launch test rows) will
-- stop granting access after this — re-create it through checkout (which writes
-- the paper) or backfill course_id/paper_id before relying on it.
-- ============================================================================

create or replace function public.has_practice_access(uid uuid, topic uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  with t as (select course_id, paper_id from public.topics where id = topic)
  select exists (
    select 1 from public.subscriptions s, t
    where s.user_id = uid
      and s.tier = 'practice'
      and s.status in ('active', 'trialing', 'past_due')
      and s.course_id is not null and s.course_id = t.course_id
      and s.paper_id is not null and s.paper_id = t.paper_id
  );
$$;
