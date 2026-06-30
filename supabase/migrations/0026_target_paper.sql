-- ============================================================================
-- 0026 — Focused paper (persistent focus selector, Wave 2 #6).
--
-- A learner who owns several papers in a class picks which paper they are
-- focusing on; the learning home + readiness scope to it, while every other
-- paper's progress stays intact and one click away. NULL = whole class (the
-- default, and the only state for a single-paper learner).
--
-- Focus is a VIEW PREFERENCE, not an entitlement — it is free to change, and it
-- never widens access: content remains governed by has_topic_access() RLS
-- (0016) regardless of which paper is focused. Updating this column is a normal
-- owner profile update (the 0024 role-change guard only protects `role`), so no
-- new policy is needed. ON DELETE SET NULL so retiring a paper can't dangle.
-- ============================================================================

alter table public.profiles
  add column if not exists target_paper uuid references public.papers (id) on delete set null;
