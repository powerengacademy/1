-- ============================================================================
-- 0021 — Free preview lessons (one per course) + anon SEO read.
--
-- Problem (ALIGNMENT_SPEC §6, OVERHAUL_PLAN): lessons_read / questions_read are
-- `to authenticated` + entitlement only. So a logged-out visitor or Googlebot
-- 404s on EVERY lesson body (no SEO, no "try a free lesson"), and an authed FREE
-- user can't read the "first lesson free" the pricing promises.
--
-- Decision (founder, 2026-06-28): give a TASTE — the first objective of each
-- course is free. Its lesson body is publicly readable (anon, for SEO + the
-- reading view) and its questions are readable by any signed-in user (so the
-- free guided lesson actually works), WITHOUT exposing the rest of the paid
-- library. We scope this to a `preview` flag on the objective (topic), so both
-- the lesson and its questions are covered by one coherent unit.
--
-- These are ADDITIVE permissive policies — they OR with the existing entitlement
-- policies (0016/0018), which are left untouched. This migration changes NO
-- lesson bodies or questions; it only adds a flag + read policies. Reversible:
-- `alter table public.topics drop column preview;` drops the column and (via
-- the dependent helper) the policies fall back to entitlement-only.
-- ============================================================================

-- 1. The preview flag on the objective (topic). Default false = paid.
alter table public.topics
  add column if not exists preview boolean not null default false;

-- 2. Flag the FIRST objective (by section order, then objective order) that has a
--    published lesson, for each PUBLISHED course. Exactly one objective per
--    course becomes the free taste.
--
-- Clear ALL preview flags FIRST so re-running after a syllabus reorder can never
-- leave a stale winner flagged (which would leak more than one free objective per
-- course). The select below then re-flags exactly the current rn=1 per course.
update public.topics set preview = false where preview = true;

with ranked as (
  select
    obj.id,
    row_number() over (
      partition by obj.course_id
      order by section.sort_order nulls last, obj.sort_order, obj.created_at
    ) as rn
  from public.topics obj
  join public.courses c on c.id = obj.course_id and c.status = 'published'
  left join public.topics section on section.id = obj.parent_topic_id
  where obj.parent_topic_id is not null
    and exists (
      select 1 from public.lessons l
      where l.topic_id = obj.id and l.status = 'published'
    )
)
update public.topics t
set preview = true
from ranked
where ranked.id = t.id and ranked.rn = 1;

-- 3. Is this topic a free preview? SECURITY DEFINER so the read policies can
--    check it without recursing through topics RLS.
create or replace function public.topic_is_preview(topic uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select preview from public.topics where id = topic), false);
$$;

-- 4a. Anon + authenticated may READ a published preview lesson body (SEO + the
--     public reading view + the free taste). Sits alongside lessons_read (0016).
drop policy if exists lessons_preview_read on public.lessons;
create policy lessons_preview_read on public.lessons
  for select to anon, authenticated
  using (status = 'published' and public.topic_is_preview(topic_id));

-- 4b. Any SIGNED-IN user may READ the verified questions of a preview objective
--     (so the free GUIDED lesson — checks + practice — works for a free account).
--     Deliberately NOT granted to anon: the public reading view shows no
--     questions, and we don't hand the question bank to logged-out scrapers.
drop policy if exists questions_preview_read on public.questions;
create policy questions_preview_read on public.questions
  for select to authenticated
  using (
    status = 'published'
    and verification_status = 'human_verified'
    and public.topic_is_preview(topic_id)
  );
