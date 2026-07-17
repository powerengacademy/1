-- ============================================================================
-- 0039 — Serving-integrity trigger: a question cannot reach learners as
-- "human_verified" without verification provenance or without an explanation.
--
-- Why a trigger, not a script gate: promotions in this project have been ad-hoc
-- one-off scripts (there is no single promotion pipeline to patch), and the
-- July 2026 bank swap shipped all 5,647 served rows with NULL
-- verified_by/verified_at (the platform's central "human-verified" claim was
-- unauditable) plus two rows with empty explanations. The DB is the one place
-- every future promotion path must pass through.
--
-- Backfill note: the July batch was attributed (verified_by = founder profile,
-- verified_at = created_at) on 2026-07-17 before this trigger was applied, so
-- all existing served rows already satisfy both rules.
-- ============================================================================

create or replace function public.enforce_question_serving_integrity()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published' and new.verification_status = 'human_verified' then
    if new.verified_by is null or new.verified_at is null then
      raise exception 'question %: human_verified requires verified_by and verified_at (who signed off, when)', new.id;
    end if;
    if new.explanation is null or btrim(new.explanation) = '' then
      raise exception 'question %: a served question requires a non-empty explanation', new.id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists questions_serving_integrity on public.questions;
create trigger questions_serving_integrity
  before insert or update on public.questions
  for each row
  execute function public.enforce_question_serving_integrity();
