-- ============================================================================
-- 0040 — readiness_snapshots: one readiness reading per learner per calendar day
-- (audit C2e). Powers the ReadinessTrajectory chart on /learn — a complete,
-- polished component that previously had NO data source, so it never rendered a
-- line. getLearningOverview upserts today's readiness score once per day
-- (fire-and-forget, best-effort) so the climb charts itself over time.
--
-- `day` is the learner's own calendar day (their stored timezone; the app owns
-- the date), stored as a plain date. One row per (user_id, day) — a same-day
-- recompute UPSERTs the latest score rather than piling up rows.
--
-- RLS: select/insert/update own rows only (mirrors lesson_progress 0035 /
-- srs_cards). Deliberately NO delete policy — the trajectory is an honest record
-- of the climb, not something a learner prunes.
-- ============================================================================

create table public.readiness_snapshots (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  score      int not null check (score >= 0 and score <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- The chart reads a user's recent snapshots in date order.
create index readiness_snapshots_user_day_idx
  on public.readiness_snapshots (user_id, day);

create trigger readiness_snapshots_set_updated_at before update on public.readiness_snapshots
  for each row execute function public.set_updated_at();

alter table public.readiness_snapshots enable row level security;

create policy readiness_snapshots_select_own on public.readiness_snapshots
  for select to authenticated using (user_id = auth.uid());
create policy readiness_snapshots_insert_own on public.readiness_snapshots
  for insert to authenticated with check (user_id = auth.uid());
create policy readiness_snapshots_update_own on public.readiness_snapshots
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
