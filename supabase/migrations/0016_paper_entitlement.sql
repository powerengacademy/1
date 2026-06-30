-- ============================================================================
-- 0016 — Per-paper entitlement (the Paper Pass model).
--
-- The headline product is the Paper Pass: a one-time purchase of a SINGLE exam
-- paper (e.g. 3A1), not the whole class. Entitlement therefore needs paper
-- granularity: an enrollment may be scoped to one paper (paper_id set) or to the
-- whole class (paper_id null — Class Pass / grant / all-access enrollment).
--
-- This migration:
--   1. adds enrollments.paper_id (nullable; null = whole class)
--   2. replaces the (user_id, course_id) uniqueness with paper-aware uniqueness
--   3. adds a paper-aware content-access predicate has_topic_access()
--   4. repoints lessons_read / questions_read RLS at it
--
-- It also RECONCILES the two paywall layers (ALIGNMENT_SPEC §6): the SQL gate now
-- honors the same grace as the app resolver — 'past_due' subscriptions and an
-- active pass_guarantee_until both keep content open — so a learner can never be
-- granted a mock by the app layer yet denied the lesson by RLS.
-- ============================================================================

-- 1. Paper scope on enrollments. NULL = whole class (Class Pass / all-access /
--    grant). A set paper_id = a Paper Pass for exactly that paper.
alter table public.enrollments
  add column paper_id uuid references public.papers (id) on delete cascade;

-- 2. Uniqueness: one row per (user, course, paper). The old (user_id, course_id)
--    constraint blocked owning several papers in a class, so replace it.
alter table public.enrollments
  drop constraint if exists enrollments_user_id_course_id_key;

-- One whole-class row per (user, course)...
create unique index if not exists enrollments_user_course_wholeclass_uniq
  on public.enrollments (user_id, course_id)
  where paper_id is null;
-- ...and one row per (user, course, paper) for paper-scoped grants.
create unique index if not exists enrollments_user_course_paper_uniq
  on public.enrollments (user_id, course_id, paper_id)
  where paper_id is not null;

create index if not exists enrollments_paper_idx on public.enrollments (paper_id);

-- 3. The paper of a topic (SECURITY DEFINER so RLS predicates can read it).
create or replace function public.paper_id_for_topic(topic uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select paper_id from public.topics where id = topic;
$$;

-- Paper-aware content access. True when the user can read content under `topic`:
--   * an active all-access / corporate subscription (incl. past_due grace), OR
--   * an enrollment for the topic's COURSE that is either whole-class
--     (paper_id null) or scoped to the topic's PAPER, and is currently live
--     (active + unexpired) OR kept open by an unexpired pass guarantee.
create or replace function public.has_topic_access(uid uuid, topic uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  with t as (select course_id, paper_id from public.topics where id = topic)
  select
    exists (
      select 1 from public.subscriptions s
      where s.user_id = uid
        and s.tier in ('all_access', 'corporate')
        and s.status in ('active', 'trialing', 'past_due')
    )
    or exists (
      select 1 from public.enrollments e
      join t on e.course_id = t.course_id
      where e.user_id = uid
        and (e.paper_id is null or e.paper_id = t.paper_id)
        and (
          (e.active and (e.expires_at is null or e.expires_at > now()))
          or (e.pass_guarantee_until is not null and e.pass_guarantee_until >= current_date)
        )
    );
$$;

-- 4. Repoint the content RLS at the paper-aware predicate.
drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and public.has_topic_access(auth.uid(), topic_id))
  );

drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and verification_status = 'human_verified'
        and public.has_topic_access(auth.uid(), topic_id))
  );
