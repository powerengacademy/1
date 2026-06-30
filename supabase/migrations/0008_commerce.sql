-- ============================================================================
-- 0008 — Commerce: billing_customers, subscriptions, enrollments. Writes happen
-- server-side via Stripe webhooks (service role); users only read their own (0012).
-- ============================================================================

create table public.billing_customers (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text unique,
  created_at         timestamptz not null default now()
);

create table public.subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.profiles (id) on delete cascade,
  tier                   subscription_tier not null,
  status                 subscription_status not null,
  stripe_customer_id     text,
  stripe_subscription_id text unique,
  price_id               text,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id);

create table public.enrollments (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles (id) on delete cascade,
  course_id            uuid not null references public.courses (id) on delete cascade,
  source               enrollment_source not null,
  active               boolean not null default true,
  granted_at           timestamptz not null default now(),
  expires_at           timestamptz,
  pass_guarantee_until date,            -- access-until-you-pass tracking (§5.13)
  created_at           timestamptz not null default now(),
  unique (user_id, course_id)
);

create index enrollments_user_idx on public.enrollments (user_id);

create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();
