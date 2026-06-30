-- ============================================================================
-- 0018 — Practice Subscription access: the question bank, but NOT lessons.
--
-- A 'practice' subscriber may read the full verified question bank (for the
-- practice engine + exam simulator) but must NOT read guided lesson bodies —
-- lessons are the full-platform product (Paper / Class / Career Pass). So we
-- widen questions_read to also admit an active practice subscription, and leave
-- lessons_read untouched (it stays gated on has_topic_access only).
-- ============================================================================

create or replace function public.has_practice_subscription(uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid
      and s.tier = 'practice'
      and s.status in ('active', 'trialing', 'past_due')
  );
$$;

-- Questions: full-platform access (has_topic_access) OR an active practice sub.
drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions
  for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (status = 'published'
        and verification_status = 'human_verified'
        and (
          public.has_topic_access(auth.uid(), topic_id)
          or public.has_practice_subscription(auth.uid())
        ))
  );

-- lessons_read is deliberately NOT changed here: a practice subscriber gets the
-- bank + exams, never the guided lessons.
