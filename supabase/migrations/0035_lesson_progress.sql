-- ============================================================================
-- 0035 — lesson_progress: cross-device resume position for the guided lesson
-- runner. One row per (user, objective/topic) holding the runner's phase
-- snapshot; previously this lived only in per-tab sessionStorage, so an
-- in-progress lesson could never follow the account to another device.
-- `phase` is text + CHECK (not an enum): it mirrors a UI-owned state machine
-- that can evolve without an enum migration each time.
-- RLS: select/insert/update own rows only — deliberately NO delete policy, so
-- completion writes a terminal phase = 'done' marker instead of removing the
-- row (the resume layer treats 'done' as "nothing to resume").
-- ============================================================================

create table public.lesson_progress (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  topic_id        uuid not null references public.topics (id) on delete cascade,
  phase           text not null check (phase in ('orient', 'teach', 'practice', 'mastery', 'done')),
  step_index      int not null default 0 check (step_index >= 0),
  practice_index  int not null default 0 check (practice_index >= 0),
  mastery_index   int not null default 0 check (mastery_index >= 0),
  mastery_correct int not null default 0 check (mastery_correct >= 0),
  lesson_correct  int not null default 0 check (lesson_correct >= 0),
  lesson_answered int not null default 0 check (lesson_answered >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, topic_id)
);

create index lesson_progress_user_idx on public.lesson_progress (user_id);

create trigger lesson_progress_set_updated_at before update on public.lesson_progress
  for each row execute function public.set_updated_at();

alter table public.lesson_progress enable row level security;
create policy lesson_progress_select_own on public.lesson_progress
  for select to authenticated using (user_id = auth.uid());
create policy lesson_progress_insert_own on public.lesson_progress
  for insert to authenticated with check (user_id = auth.uid());
create policy lesson_progress_update_own on public.lesson_progress
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
