-- ============================================================================
-- 0003 — Identity. profiles is 1:1 with auth.users (the auth row is the source
-- of truth for credentials; profiles holds app data). Auto-created by the
-- handle_new_user() trigger defined in 0011.
-- ============================================================================

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  full_name    text,
  display_name text,
  avatar_url   text,
  locale       locale not null default 'en',
  role         user_role not null default 'student',
  target_class class_level,
  exam_date    date,
  goal         text,
  onboarded_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
