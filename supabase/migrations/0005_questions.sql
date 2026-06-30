-- ============================================================================
-- 0005 — Questions (the verified bank) + question_drafts (authoring pipeline).
-- NOTHING reaches learners unless verification_status = 'human_verified' AND
-- status = 'published' (§4.4, §13). Enforced in app + RLS (0012).
-- ============================================================================

create table public.questions (
  id                  uuid primary key default gen_random_uuid(),
  topic_id            uuid not null references public.topics (id) on delete cascade,
  course_id           uuid not null references public.courses (id) on delete cascade,
  class_level         class_level not null,
  stem                text not null,
  options             jsonb not null,            -- string[]
  answer_index        int not null check (answer_index >= 0),
  explanation         text not null,
  difficulty          difficulty not null default 'medium',
  difficulty_value    smallint not null default 3 check (difficulty_value between 1 and 5),
  tags                text[] not null default '{}',
  verification_status verification_status not null default 'draft',
  verified_by         uuid references public.profiles (id) on delete set null,
  verified_at         timestamptz,
  author_id           uuid references public.profiles (id) on delete set null,
  status              content_status not null default 'draft',
  locale              locale not null default 'en',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint questions_options_is_array check (jsonb_typeof(options) = 'array')
);

create index questions_topic_idx on public.questions (topic_id);
create index questions_course_idx on public.questions (course_id);
create index questions_verification_idx on public.questions (verification_status, status);
create index questions_tags_idx on public.questions using gin (tags);

create table public.question_drafts (
  id             uuid primary key default gen_random_uuid(),
  question_id    uuid references public.questions (id) on delete set null,
  topic_id       uuid references public.topics (id) on delete set null,
  course_id      uuid references public.courses (id) on delete set null,
  class_level    class_level,
  stem           text not null,
  options        jsonb not null default '[]',
  answer_index   int,
  explanation    text,
  difficulty     difficulty,
  tags           text[] not null default '{}',
  review_status  review_status not null default 'pending',
  reviewer_id    uuid references public.profiles (id) on delete set null,
  reviewer_notes text,
  author_id      uuid references public.profiles (id) on delete set null,
  ai_generated   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index question_drafts_status_idx on public.question_drafts (review_status);

create trigger questions_set_updated_at before update on public.questions
  for each row execute function public.set_updated_at();
create trigger question_drafts_set_updated_at before update on public.question_drafts
  for each row execute function public.set_updated_at();
