-- ============================================================================
-- 0009 — B2B: organizations, org_members, seats. (§5.16)
-- ============================================================================

create table public.organizations (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  slug               text not null unique,
  owner_id           uuid not null references public.profiles (id) on delete restrict,
  billing_email      text,
  stripe_customer_id text,
  seats_total        int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table public.org_members (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id         uuid references public.profiles (id) on delete cascade,
  invited_email   text,
  role            member_role not null default 'member',
  status          org_member_status not null default 'invited',
  joined_at       timestamptz,
  created_at      timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index org_members_org_idx on public.org_members (organization_id);
create index org_members_user_idx on public.org_members (user_id);

create table public.seats (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  assigned_to     uuid references public.profiles (id) on delete set null,
  status          seat_status not null default 'available',
  assigned_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index seats_org_idx on public.seats (organization_id);

create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();
