-- ============================================================================
-- 0013 — Content reports. The live content-oversight net (CLAUDE.md §4.4/§13):
-- any learner can flag a lesson/question with a note; staff triage the queue and
-- fix fast. NEW migration (never edits prior ones).
-- ============================================================================

create type content_report_kind as enum ('lesson', 'question', 'other');
create type content_report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

create table public.content_reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  kind         content_report_kind not null,
  -- The flagged item (lesson/question id). Null for kind='other'. No FK: the id
  -- may point at either table and content rows can be re-authored.
  item_id      uuid,
  -- Free-text slug/route context to locate the item even if item_id is absent.
  item_ref     text,
  note         text not null,
  route        text,
  status       content_report_status not null default 'open',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index content_reports_status_idx on public.content_reports (status, created_at desc);
create index content_reports_user_idx on public.content_reports (user_id);

create trigger content_reports_set_updated_at
  before update on public.content_reports
  for each row execute function public.set_updated_at();

-- ---- RLS: owner can file + see their own; staff triage all ----
alter table public.content_reports enable row level security;

create policy content_reports_insert_own on public.content_reports
  for insert to authenticated with check (user_id = auth.uid());

create policy content_reports_select_own_or_staff on public.content_reports
  for select to authenticated
  using (user_id = auth.uid() or public.is_staff(auth.uid()));

create policy content_reports_update_staff on public.content_reports
  for update to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
