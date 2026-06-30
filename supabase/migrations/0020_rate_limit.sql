-- ============================================================================
-- 0020 — Rate limiting (data-theft / abuse prevention). There was NO request
-- throttling anywhere; this adds a Postgres-backed fixed-window limiter (no new
-- infra like Redis). Each (key, window) bucket holds a count; the increment_rate_limit
-- RPC atomically bumps and returns it so concurrent requests can't undercount.
--
-- Used to throttle the tutor, exam-grade, checkout, auth, and analytics endpoints
-- per user / per IP, capping bulk scraping of the paid question bank and abuse of
-- the AI endpoint. Old windows can be purged by a periodic job (cleanup_rate_limits).
-- ============================================================================

create table public.rate_limit_counters (
  key          text not null,
  window_start timestamptz not null,
  count        int not null default 0,
  primary key (key, window_start)
);

-- Service-role only: no client ever reads or writes this. RLS on, no policies.
alter table public.rate_limit_counters enable row level security;

-- Atomically increment and return the new count for a (key, window) bucket.
create or replace function public.increment_rate_limit(p_key text, p_window_start timestamptz)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  new_count int;
begin
  insert into public.rate_limit_counters (key, window_start, count)
  values (p_key, p_window_start, 1)
  on conflict (key, window_start)
  do update set count = public.rate_limit_counters.count + 1
  returning count into new_count;
  return new_count;
end;
$$;

-- Housekeeping: drop buckets older than a day. Call from a scheduled job/cron.
create or replace function public.cleanup_rate_limits()
returns void
language sql security definer set search_path = public
as $$
  delete from public.rate_limit_counters where window_start < now() - interval '1 day';
$$;
