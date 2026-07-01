-- ============================================================================
-- 0001 — Extensions + shared trigger helpers
-- Power Eng Academy schema. Apply in numeric order. RLS is enabled in 0012.
-- ============================================================================

create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists vector;      -- pgvector for RAG embeddings (§4.2)

-- Generic updated_at maintainer, attached to tables with an updated_at column.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
