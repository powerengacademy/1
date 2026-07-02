import { z } from 'zod';

/**
 * Enumerated domain types shared across every module. Each export is BOTH a Zod
 * schema (runtime value) and a TypeScript type (same identifier). The string
 * values match the Postgres enum labels in supabase/migrations.
 */

export const ClassLevel = z.enum([
  '5th',
  '4th',
  '3rd',
  '2nd',
  '1st',
  'refrigeration',
  'compressor',
  'special_boiler',
]);
export type ClassLevel = z.infer<typeof ClassLevel>;

export const Locale = z.enum(['en', 'fr']);
export type Locale = z.infer<typeof Locale>;

/** App authorization role (distinct from B2B org roles). Drives RLS admin checks. */
export const UserRole = z.enum(['student', 'author', 'reviewer', 'admin']);
export type UserRole = z.infer<typeof UserRole>;

export const Difficulty = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof Difficulty>;

/** Question verification pipeline. NOTHING ships to learners unless human_verified (§4.4, §13). */
export const VerificationStatus = z.enum(['draft', 'ai_drafted', 'human_verified', 'rejected']);
export type VerificationStatus = z.infer<typeof VerificationStatus>;

/** Draft authoring review workflow status (§5.17 admin authoring pipeline). */
export const ReviewStatus = z.enum([
  'pending',
  'in_review',
  'approved',
  'changes_requested',
  'rejected',
]);
export type ReviewStatus = z.infer<typeof ReviewStatus>;

/** Generic publish lifecycle for catalog content (courses, lessons, topics). */
export const ContentStatus = z.enum(['draft', 'published', 'archived']);
export type ContentStatus = z.infer<typeof ContentStatus>;

/**
 * Subscription tiers. `practice` is the Practice Exam Subscription ($69/mo) —
 * the question bank + practice exams + exam simulator only, with NO guided
 * lessons and NO tutor (a distinct product from the full-platform passes).
 * `level_pass` is a one-time pass (Paper Pass / Class Pass → an enrollment, not
 * a recurring sub). `all_access` is the $109/mo everything-monthly subscription
 * (every class + tutor, no pass guarantee) — also grantable as an admin comp.
 * `corporate` = Teams.
 */
export const SubscriptionTier = z.enum([
  'free',
  'practice',
  'level_pass',
  'all_access',
  'corporate',
]);
export type SubscriptionTier = z.infer<typeof SubscriptionTier>;

/** Mirrors Stripe subscription statuses. */
export const SubscriptionStatus = z.enum([
  'trialing',
  'active',
  'past_due',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'unpaid',
  'paused',
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatus>;

export const EnrollmentSource = z.enum(['free', 'level_pass', 'all_access', 'corporate', 'grant']);
export type EnrollmentSource = z.infer<typeof EnrollmentSource>;

/** B2B organization membership role (§5.16). */
export const MemberRole = z.enum(['owner', 'admin', 'member']);
export type MemberRole = z.infer<typeof MemberRole>;

export const OrgMemberStatus = z.enum(['invited', 'active', 'revoked']);
export type OrgMemberStatus = z.infer<typeof OrgMemberStatus>;

export const SeatStatus = z.enum(['available', 'assigned', 'revoked']);
export type SeatStatus = z.infer<typeof SeatStatus>;

export const ExamAttemptStatus = z.enum(['in_progress', 'submitted', 'abandoned']);
export type ExamAttemptStatus = z.infer<typeof ExamAttemptStatus>;

/** Where a question attempt originated — keeps practice/exam/srs/diagnostic analytics separable. */
export const AttemptContext = z.enum(['practice', 'exam', 'srs', 'diagnostic', 'tutor']);
export type AttemptContext = z.infer<typeof AttemptContext>;

/** Live Claude tutor vs deterministic offline coach fallback (§4.5). */
export const TutorMode = z.enum(['live', 'offline_coach']);
export type TutorMode = z.infer<typeof TutorMode>;

export const TutorRole = z.enum(['system', 'user', 'assistant']);
export type TutorRole = z.infer<typeof TutorRole>;

/** The tutor per-turn formative assessment tag — feeds the mastery delta pipeline (§4). */
export const TutorAssessment = z.enum(['correct', 'partial', 'incorrect']);
export type TutorAssessment = z.infer<typeof TutorAssessment>;

/** The flow engine "next best action" variants (§6). */
export const NextActionType = z.enum([
  'diagnostic',
  'review',
  'near_mastery', // an objective is 55-64% — one session to cross the pass line
  'drill_weak',
  'exam_sim',
  'next_topic',
  'exam_ready',
  'explore_catalog',
]);
export type NextActionType = z.infer<typeof NextActionType>;

/** RAG knowledge-base chunk provenance (§4.2). */
export const KbSourceType = z.enum([
  'lesson',
  'syllabus',
  'curated',
  'note',
  'question_explanation',
]);
export type KbSourceType = z.infer<typeof KbSourceType>;

export const ReferralStatus = z.enum(['pending', 'signed_up', 'converted', 'rewarded']);
export type ReferralStatus = z.infer<typeof ReferralStatus>;

export const EmailStatus = z.enum(['pending', 'subscribed', 'unsubscribed', 'bounced']);
export type EmailStatus = z.infer<typeof EmailStatus>;

export const NoteKind = z.enum(['note', 'flashcard', 'saved_question']);
export type NoteKind = z.infer<typeof NoteKind>;
