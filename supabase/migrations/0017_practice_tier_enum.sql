-- ============================================================================
-- 0017 — Add the 'practice' subscription tier (the Practice Exam Subscription:
-- question bank + practice exams + exam simulator, NO guided lessons, NO tutor).
--
-- This is intentionally its OWN migration: Postgres forbids using a newly-added
-- enum value in the same transaction that adds it, so the predicate + policy
-- that reference 'practice' live in 0018 (which runs in a later transaction).
-- ============================================================================

alter type public.subscription_tier add value if not exists 'practice' before 'level_pass';
