-- ============================================================================
-- 0036 — lesson_progress.lesson_id: pin a saved resume position to the exact
-- lesson row it was recorded against.
--
-- Bug this closes: content promotions (e.g. a rewritten lesson) publish a NEW
-- lessons row for the same topic and retire the old one (status flip, never
-- deleted/mutated in place — see docs on the additive-draft pattern). A
-- learner who had already reached 'practice'/'mastery' phase on the OLD
-- lesson would, on their next visit, resume straight into practice/mastery
-- against the NEW lesson's different step structure — skipping teach
-- entirely (looks like "asking questions before teaching" and "didn't see
-- the new content"). lesson_progress had no way to know its saved phase/step
-- was recorded against content that no longer exists.
--
-- Fix: stamp the serving lesson's id alongside the phase. The resume layer
-- (lesson-resume.ts) now discards a saved position whose lesson_id doesn't
-- match the objective's CURRENTLY PUBLISHED lesson id, and starts fresh at
-- 'orient' instead. Existing rows (all NULL here) fail that match
-- automatically, self-healing the already-affected accounts with no backfill.
-- ============================================================================

alter table public.lesson_progress
  add column lesson_id uuid references public.lessons (id) on delete set null;
