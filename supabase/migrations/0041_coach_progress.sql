-- ============================================================================
-- 0041 — coach_progress: the new learner app's saved state (approved by the
-- founder 2026-12-07). One row per learner per paper. `data` holds the coach
-- engine's learner state (src/coach): per-beat memory, question exposure, traps,
-- the sealed mock reserve, the answer log, exams and settings.
--
-- `version` is bumped on every save; a write states the version it read, so two
-- devices can't silently overwrite each other (the API returns 409 + the newer row).
-- A JSON document is right for the pilot (a few hundred beats). When a whole paper
-- (~2,600 beats) is live, split memory and the answer log into their own tables.
--
-- RLS: a learner reads, creates, updates and deletes (reset) only their own rows.
-- Additive only: nothing that exists changes.
-- ============================================================================

create table public.coach_progress (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  paper_id   text not null check (paper_id ~ '^[0-9][A-Z][0-9]?$'),
  data       jsonb not null,
  version    int  not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, paper_id),
  -- A guard against runaway rows (the pilot's state is a few KB).
  constraint coach_progress_data_size check (pg_column_size(data) < 4000000)
);

create trigger coach_progress_set_updated_at before update on public.coach_progress
  for each row execute function public.set_updated_at();

alter table public.coach_progress enable row level security;

create policy coach_progress_select_own on public.coach_progress
  for select to authenticated using (user_id = auth.uid());
create policy coach_progress_insert_own on public.coach_progress
  for insert to authenticated with check (user_id = auth.uid());
create policy coach_progress_update_own on public.coach_progress
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy coach_progress_delete_own on public.coach_progress
  for delete to authenticated using (user_id = auth.uid());
