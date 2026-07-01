-- ============================================================================
-- 0033 — Lock down the rate-limiter RPCs + harden two function search_paths.
--
-- Audit finding P0-3 (the ACTIONABLE, verified-safe part): the SECURITY DEFINER
-- rate-limiter functions were EXECUTE-able by anon/authenticated via PostgREST
-- (`/rest/v1/rpc/increment_rate_limit`). The migration header for 0020 falsely
-- claimed "service-role only" but never REVOKEd. An anonymous caller could:
--   * POST increment_rate_limit with a victim's deterministic key
--     ("tutor:<uuid>" 15/60s, "exam-grade:<uuid>" 40/60s) each window to lock a
--     paying user out of the tutor/grader (429), and
--   * insert unbounded arbitrary keys to bloat rate_limit_counters.
-- These functions are NEVER referenced by an RLS policy (verified: 0 policies
-- reference them) and are only called through the service-role admin client, so
-- revoking EXECUTE from anon/authenticated is safe and changes no app behaviour
-- (checkRateLimit runs as service_role, which retains EXECUTE).
--
-- NOTE (deliberately NOT done here): the audit also proposed revoking EXECUTE on
-- the authz PREDICATE helpers (is_admin, has_topic_access, has_course_access, …).
-- That is UNSAFE and was rejected after an empirical test on this database:
-- functions referenced inside an RLS policy have their EXECUTE privilege checked
-- against the QUERYING role, so revoking them throws "permission denied for
-- function …" and breaks every gated read for logged-in users. The residual
-- (anon can call is_admin(uuid) as a boolean oracle over arbitrary UUIDs) is a
-- low-value information disclosure with no content/money impact, and cannot be
-- closed by REVOKE without breaking RLS. Documented as an accepted residual.
--
-- Also folds in the P3 hardening: pin search_path on the two functions that were
-- missing it (a mutable search_path lets a role with temp-schema rights shadow
-- an unqualified object referenced inside a SECURITY DEFINER function).
-- ============================================================================

-- --- P0-3: rate-limiter RPCs are service-role only ---
revoke execute on function public.increment_rate_limit(text, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.cleanup_rate_limits()
  from public, anon, authenticated;
grant execute on function public.increment_rate_limit(text, timestamptz) to service_role;
grant execute on function public.cleanup_rate_limits() to service_role;

-- --- P3: pin search_path on the last two functions missing it ---
-- set_updated_at (0001) is a trigger fn touched on every table's updated_at.
-- match_kb_chunks (0011) is the RAG retrieval used by the tutor. Both keep their
-- existing behaviour; we only fix the mutable-search_path advisory.
alter function public.set_updated_at() set search_path = public;
alter function public.match_kb_chunks(vector, int, uuid, uuid) set search_path = public;
