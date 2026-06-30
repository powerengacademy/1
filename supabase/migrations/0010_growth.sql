-- ============================================================================
-- 0010 — Growth + analytics: study_days (streaks), pass_reports (north-star),
-- referrals, email_subscribers, user_notes. (§5.10, §5.14, §2)
-- ============================================================================

create table public.study_days (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  day                date not null,
  minutes            int not null default 0,
  questions_answered int not null default 0,
  xp                 int not null default 0,
  created_at         timestamptz not null default now(),
  unique (user_id, day)
);

create table public.pass_reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  course_id    uuid references public.courses (id) on delete set null,
  class_level  class_level not null,
  exam_date    date,
  passed       boolean not null,
  score        numeric(5, 2),
  jurisdiction text,
  verified     boolean not null default false,
  notes        text,
  created_at   timestamptz not null default now()
);

create table public.referrals (
  id               uuid primary key default gen_random_uuid(),
  referrer_id      uuid not null references public.profiles (id) on delete cascade,
  code             text not null unique,
  referred_email   text,
  referred_user_id uuid references public.profiles (id) on delete set null,
  status           referral_status not null default 'pending',
  reward_granted   boolean not null default false,
  created_at       timestamptz not null default now()
);

create table public.email_subscribers (
  id           uuid primary key default gen_random_uuid(),
  email        text not null unique,
  user_id      uuid references public.profiles (id) on delete set null,
  source       text,
  locale       locale not null default 'en',
  status       email_status not null default 'pending',
  tags         text[] not null default '{}',
  confirmed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table public.user_notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        note_kind not null,
  topic_id    uuid references public.topics (id) on delete set null,
  question_id uuid references public.questions (id) on delete set null,
  title       text,
  body        text,
  front       text,
  back        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index user_notes_user_idx on public.user_notes (user_id);

create trigger user_notes_set_updated_at before update on public.user_notes
  for each row execute function public.set_updated_at();
