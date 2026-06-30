-- ============================================================================
-- 0006 — Practice + learning state: exam_attempts, attempts, srs_cards, mastery.
-- All are per-user and locked to the owner by RLS (0012).
-- ============================================================================

create table public.exam_attempts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  course_id       uuid not null references public.courses (id) on delete cascade,
  paper_id        uuid references public.papers (id) on delete set null,
  status          exam_attempt_status not null default 'in_progress',
  total_questions int not null default 0,
  correct_count   int not null default 0,
  score           numeric(4, 3),            -- fraction 0..1
  pass_mark       numeric(4, 3) not null default 0.65,
  passed          boolean,
  duration_seconds int,
  answers         jsonb not null default '[]',   -- ExamAnswer[]
  breakdown       jsonb not null default '[]',   -- ExamTopicBreakdown[]
  started_at      timestamptz not null default now(),
  submitted_at    timestamptz,
  created_at      timestamptz not null default now()
);

create index exam_attempts_user_idx on public.exam_attempts (user_id);
create index exam_attempts_course_idx on public.exam_attempts (course_id);

create table public.attempts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  question_id      uuid not null references public.questions (id) on delete cascade,
  exam_attempt_id  uuid references public.exam_attempts (id) on delete set null,
  tutor_session_id uuid,  -- FK added in 0007 (tutor_sessions created there)
  context          attempt_context not null,
  selected_index   int,
  is_correct       boolean not null,
  time_ms          int,
  created_at       timestamptz not null default now()
);

create index attempts_user_idx on public.attempts (user_id);
create index attempts_question_idx on public.attempts (question_id);
create index attempts_exam_idx on public.attempts (exam_attempt_id);

create table public.srs_cards (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  question_id      uuid not null references public.questions (id) on delete cascade,
  ease             numeric(4, 2) not null default 2.5,
  interval_days    int not null default 0,
  due_date         date not null default current_date,
  reps             int not null default 0,
  lapses           int not null default 0,
  last_grade       smallint check (last_grade between 0 and 5),
  last_reviewed_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, question_id)
);

create index srs_cards_due_idx on public.srs_cards (user_id, due_date);

create table public.mastery (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  topic_id          uuid not null references public.topics (id) on delete cascade,
  score             numeric(5, 2) not null default 0 check (score between 0 and 100),
  attempts_count    int not null default 0,
  last_practiced_at timestamptz,
  updated_at        timestamptz not null default now(),
  unique (user_id, topic_id)
);

create index mastery_user_idx on public.mastery (user_id);

create trigger srs_cards_set_updated_at before update on public.srs_cards
  for each row execute function public.set_updated_at();
create trigger mastery_set_updated_at before update on public.mastery
  for each row execute function public.set_updated_at();
