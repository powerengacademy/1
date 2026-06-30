-- ============================================================================
-- 0004 — Catalog: courses (a class ticket) -> papers (exam papers) -> topics
-- (the SOPEEC syllabus tree, self-referencing) -> lessons. (§5.8, §5.9)
-- ============================================================================

create table public.courses (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique,
  class_level         class_level not null,
  title               text not null,
  subtitle            text,
  description         text,
  exam_question_count int,
  pass_mark           numeric(4, 3) not null default 0.65,
  est_study_hours     int,
  sort_order          int not null default 0,
  status              content_status not null default 'draft',
  locale              locale not null default 'en',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.papers (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references public.courses (id) on delete cascade,
  code          text not null,
  title         text not null,
  description   text,
  exam_weight   numeric(4, 3),
  question_count int,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (course_id, code)
);

create table public.topics (
  id              uuid primary key default gen_random_uuid(),
  course_id       uuid not null references public.courses (id) on delete cascade,
  paper_id        uuid references public.papers (id) on delete set null,
  parent_topic_id uuid references public.topics (id) on delete set null,
  slug            text not null,
  title           text not null,
  description     text,
  weight          numeric(4, 3),
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (course_id, slug)
);

create index topics_course_idx on public.topics (course_id);
create index topics_paper_idx on public.topics (paper_id);
create index topics_parent_idx on public.topics (parent_topic_id);

create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics (id) on delete cascade,
  slug        text not null,
  title       text not null,
  summary     text,
  body        text,
  est_minutes int,
  sort_order  int not null default 0,
  status      content_status not null default 'draft',
  locale      locale not null default 'en',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (topic_id, slug)
);

create index lessons_topic_idx on public.lessons (topic_id);

create trigger courses_set_updated_at before update on public.courses
  for each row execute function public.set_updated_at();
create trigger papers_set_updated_at before update on public.papers
  for each row execute function public.set_updated_at();
create trigger topics_set_updated_at before update on public.topics
  for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute function public.set_updated_at();
