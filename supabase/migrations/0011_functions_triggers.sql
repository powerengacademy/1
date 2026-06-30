-- ============================================================================
-- 0011 — Functions + triggers: new-user provisioning, RLS helper predicates,
-- and the RAG similarity search. Helpers are SECURITY DEFINER so they can read
-- RLS-protected tables without causing policy recursion.
-- ============================================================================

-- On signup, create the profile + an empty learner model.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;

  insert into public.learner_models (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---- RLS predicate helpers ----

create or replace function public.is_admin(uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.role = 'admin');
$$;

create or replace function public.is_staff(uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.role in ('author', 'reviewer', 'admin')
  );
$$;

create or replace function public.is_org_member(uid uuid, org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.org_members m
    where m.organization_id = org and m.user_id = uid and m.status = 'active'
  ) or exists (
    select 1 from public.organizations o where o.id = org and o.owner_id = uid
  );
$$;

create or replace function public.is_org_admin(uid uuid, org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.org_members m
    where m.organization_id = org and m.user_id = uid
      and m.role in ('owner', 'admin') and m.status = 'active'
  ) or exists (
    select 1 from public.organizations o where o.id = org and o.owner_id = uid
  );
$$;

create or replace function public.course_id_for_topic(topic uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select course_id from public.topics where id = topic;
$$;

-- Does the user have access to a course (active enrollment OR all-access/corporate sub)?
create or replace function public.has_course_access(uid uuid, course uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.enrollments e
    where e.user_id = uid and e.course_id = course and e.active
      and (e.expires_at is null or e.expires_at > now())
  ) or exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.tier in ('all_access', 'corporate')
      and s.status in ('active', 'trialing')
  );
$$;

-- ---- RAG retrieval (§4.2). Cosine distance over the HNSW index. ----
create or replace function public.match_kb_chunks(
  query_embedding vector(1536),
  match_count int default 6,
  filter_course uuid default null,
  filter_topic uuid default null
)
returns table (
  id uuid,
  content text,
  title text,
  source_type kb_source_type,
  similarity float
)
language sql stable
as $$
  select
    c.id,
    c.content,
    c.title,
    c.source_type,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.kb_chunks c
  where c.embedding is not null
    and (filter_course is null or c.course_id = filter_course)
    and (filter_topic is null or c.topic_id = filter_topic)
  order by c.embedding <=> query_embedding
  limit match_count;
$$;
