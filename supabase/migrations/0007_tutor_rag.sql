-- ============================================================================
-- 0007 — AI instructor + RAG: tutor_sessions, tutor_messages, learner_models,
-- kb_chunks (pgvector), ai_usage (token metering). (§4)
-- ============================================================================

create table public.tutor_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  course_id     uuid references public.courses (id) on delete set null,
  topic_id      uuid references public.topics (id) on delete set null,
  mode          tutor_mode not null default 'live',
  title         text,
  message_count int not null default 0,
  tokens_used   int not null default 0,
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index tutor_sessions_user_idx on public.tutor_sessions (user_id);

-- Deferred FK from 0006 — now that tutor_sessions exists.
alter table public.attempts
  add constraint attempts_tutor_session_fk
  foreign key (tutor_session_id) references public.tutor_sessions (id) on delete set null;

create table public.tutor_messages (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tutor_sessions (id) on delete cascade,
  role       tutor_role not null,
  content    text not null,
  assessment tutor_assessment,
  tokens     int,
  created_at timestamptz not null default now()
);

create index tutor_messages_session_idx on public.tutor_messages (session_id);

-- Persisted qualitative learner model (§4.1). Per-topic numeric mastery is in `mastery`.
create table public.learner_models (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references public.profiles (id) on delete cascade,
  misconceptions jsonb not null default '[]',
  error_patterns jsonb not null default '[]',
  strengths      jsonb not null default '[]',
  pace           text,
  affect         text,
  summary        text,
  updated_at     timestamptz not null default now()
);

-- RAG knowledge base. embedding dimension (1536) MUST match EMBEDDING_DIM in
-- src/contracts/constants.ts and the configured EMBEDDING_MODEL.
create table public.kb_chunks (
  id          uuid primary key default gen_random_uuid(),
  source_type kb_source_type not null,
  source_id   uuid,
  course_id   uuid references public.courses (id) on delete set null,
  topic_id    uuid references public.topics (id) on delete set null,
  class_level class_level,
  title       text,
  content     text not null,
  token_count int,
  embedding   vector(1536),
  metadata    jsonb not null default '{}',
  checksum    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index kb_chunks_embedding_idx on public.kb_chunks
  using hnsw (embedding vector_cosine_ops);
create index kb_chunks_topic_idx on public.kb_chunks (topic_id);
create index kb_chunks_course_idx on public.kb_chunks (course_id);

-- Per-user AI token metering for fair-use caps (§4.3, §13). Written server-side.
create table public.ai_usage (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  session_id    uuid references public.tutor_sessions (id) on delete set null,
  model         text,
  input_tokens  int not null default 0,
  output_tokens int not null default 0,
  cost_usd      numeric(10, 5),
  created_at    timestamptz not null default now()
);

create index ai_usage_user_time_idx on public.ai_usage (user_id, created_at);

create trigger tutor_sessions_set_updated_at before update on public.tutor_sessions
  for each row execute function public.set_updated_at();
create trigger learner_models_set_updated_at before update on public.learner_models
  for each row execute function public.set_updated_at();
create trigger kb_chunks_set_updated_at before update on public.kb_chunks
  for each row execute function public.set_updated_at();
