-- ============================================================================
-- 0002 — Enumerated types. Labels MUST match src/contracts/enums.ts exactly.
-- ============================================================================

create type class_level as enum (
  '5th', '4th', '3rd', '2nd', '1st', 'refrigeration', 'compressor', 'special_boiler'
);

create type locale as enum ('en', 'fr');

create type user_role as enum ('student', 'author', 'reviewer', 'admin');

create type difficulty as enum ('easy', 'medium', 'hard');

create type verification_status as enum ('draft', 'ai_drafted', 'human_verified', 'rejected');

create type review_status as enum (
  'pending', 'in_review', 'approved', 'changes_requested', 'rejected'
);

create type content_status as enum ('draft', 'published', 'archived');

create type subscription_tier as enum ('free', 'level_pass', 'all_access', 'corporate');

create type subscription_status as enum (
  'trialing', 'active', 'past_due', 'canceled',
  'incomplete', 'incomplete_expired', 'unpaid', 'paused'
);

create type enrollment_source as enum ('free', 'level_pass', 'all_access', 'corporate', 'grant');

create type member_role as enum ('owner', 'admin', 'member');

create type org_member_status as enum ('invited', 'active', 'revoked');

create type seat_status as enum ('available', 'assigned', 'revoked');

create type exam_attempt_status as enum ('in_progress', 'submitted', 'abandoned');

create type attempt_context as enum ('practice', 'exam', 'srs', 'diagnostic', 'tutor');

create type tutor_mode as enum ('live', 'offline_coach');

create type tutor_role as enum ('system', 'user', 'assistant');

create type tutor_assessment as enum ('correct', 'partial', 'incorrect');

create type kb_source_type as enum (
  'lesson', 'syllabus', 'curated', 'note', 'question_explanation'
);

create type referral_status as enum ('pending', 'signed_up', 'converted', 'rewarded');

create type email_status as enum ('pending', 'subscribed', 'unsubscribed', 'bounced');

create type note_kind as enum ('note', 'flashcard', 'saved_question');
