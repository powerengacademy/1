-- ============================================================================
-- 0029 — Per-paper Practice subscription scope.
--
-- The Practice subscription is SOLD per paper ($149/mo, $49 to switch) but was
-- ENFORCED as all-papers-all-classes: the subscriptions row had no paper, the RLS
-- predicate has_practice_subscription(uid) granted the ENTIRE global verified bank,
-- and resolveAccess granted every paper. This binds a practice subscription to ONE
-- paper (server-owned), scopes the question-bank RLS to it, and makes the free
-- preview PER-PAPER so a subscriber (or owner) gets THEIR paper's first lesson.
-- ============================================================================

-- 1. Server-owned paper scope on the subscription. NULL = legacy whole-course /
--    non-practice tier. Set by the webhook from the checkout's paper metadata.
alter table public.subscriptions
  add column if not exists course_id uuid references public.courses (id) on delete set null,
  add column if not exists paper_id uuid references public.papers (id) on delete set null;

-- 2. Paper-scoped practice access: an active practice sub grants a topic ONLY when the
--    topic's course+paper match the subscription's scope (a null scope = whole course,
--    for legacy rows). Replaces has_practice_subscription(uid), which ignored the topic.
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
      and (s.course_id is null or s.course_id = t.course_id)
      and (s.paper_id is null or s.paper_id = t.paper_id)
  );
$$;

-- 3. Re-point the question-bank RLS at the paper-scoped predicate (lessons stay
--    has_topic_access only — practice never gets guided lessons).
drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and verification_status = 'human_verified'
        and (
          public.has_topic_access(auth.uid(), topic_id)
          or public.has_practice_access(auth.uid(), topic_id)
        ))
  );

-- 4. Free preview becomes PER-PAPER: flag the first lesson-bearing objective of EACH
--    paper (was one-per-course = only the first paper's first objective). This makes a
--    practice subscriber's / owner's paper expose its own first lesson, and gives SEO a
--    preview per paper. The FREE tier is still limited to one lesson (its focused paper)
--    at the app layer; this only governs which objective bodies are publicly readable.
update public.topics set preview = false where preview = true;

with ranked as (
  select
    obj.id,
    row_number() over (
      partition by obj.paper_id
      order by section.sort_order nulls last, obj.sort_order, obj.created_at
    ) as rn
  from public.topics obj
  join public.courses c on c.id = obj.course_id and c.status = 'published'
  left join public.topics section on section.id = obj.parent_topic_id
  where obj.parent_topic_id is not null
    and obj.paper_id is not null
    and exists (
      select 1 from public.lessons l where l.topic_id = obj.id and l.status = 'published'
    )
)
update public.topics t
set preview = true
from ranked
where ranked.id = t.id and ranked.rn = 1;
