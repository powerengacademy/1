import { z } from 'zod';
import {
  AttemptContext,
  ClassLevel,
  ContentStatus,
  Difficulty,
  EmailStatus,
  EnrollmentSource,
  ExamAttemptStatus,
  KbSourceType,
  Locale,
  MemberRole,
  NoteKind,
  OrgMemberStatus,
  ReferralStatus,
  ReviewStatus,
  SeatStatus,
  SubscriptionStatus,
  SubscriptionTier,
  TutorAssessment,
  TutorMode,
  TutorRole,
  UserRole,
  VerificationStatus,
} from './enums';

/**
 * Domain entity contracts. These are the app-facing (camelCase) models exchanged
 * between modules. The raw DB rows (snake_case) are typed separately by the
 * generated supabase/database.types.ts; each module maps row <-> domain at its
 * data boundary (see docs/ARCHITECTURE.md, "Data access").
 */

// ---- shared scalars ----
export const Uuid = z.string().uuid();
/** ISO-8601 timestamp with offset (Postgres timestamptz). */
export const Timestamp = z.string().datetime({ offset: true });
/** Calendar date, no time (Postgres date). */
export const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
/** A mastery / percentage score, 0-100. */
export const Score100 = z.number().min(0).max(100);

// ---- identity ----
export const Profile = z.object({
  id: Uuid, // === auth.users.id
  fullName: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().url().nullable(),
  locale: Locale.default('en'),
  role: UserRole.default('student'),
  targetClass: ClassLevel.nullable(),
  /** The paper the learner is currently focusing on (null = whole class). A view
   *  preference only — it never widens content access (RLS still governs that). */
  targetPaper: Uuid.nullable().default(null),
  examDate: DateOnly.nullable(),
  goal: z.string().nullable(),
  onboardedAt: Timestamp.nullable(),
  /** Onboarding redesign: low-friction first name, persona, committed study pace. */
  firstName: z.string().nullable().default(null),
  persona: z.string().nullable().default(null),
  studyPace: z.string().nullable().default(null),
  /** Motivation system: gates the FirstBeginMoment overlay. */
  firstLessonBegun: z.boolean().default(false),
  motivatorMomentsShown: z.array(z.string()).default([]),
  lastSeenAt: Timestamp.nullable().default(null),
  /** Validated IANA timezone synced from the learner's device (lib/dates).
   *  Null = not yet synced; day boundaries then fall back to UTC. */
  timezone: z.string().nullable().default(null),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Profile = z.infer<typeof Profile>;

// ---- catalog ----
export const Course = z.object({
  id: Uuid,
  slug: z.string(),
  classLevel: ClassLevel,
  title: z.string(),
  subtitle: z.string().nullable(),
  description: z.string().nullable(),
  examQuestionCount: z.number().int().nonnegative().nullable(),
  passMark: z.number().min(0).max(1).default(0.65),
  estStudyHours: z.number().int().nonnegative().nullable(),
  sortOrder: z.number().int().default(0),
  status: ContentStatus.default('draft'),
  locale: Locale.default('en'),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Course = z.infer<typeof Course>;

export const Paper = z.object({
  id: Uuid,
  courseId: Uuid,
  code: z.string(), // e.g. "3A1"
  title: z.string(),
  description: z.string().nullable(),
  examWeight: z.number().min(0).max(1).nullable(),
  questionCount: z.number().int().nonnegative().nullable(),
  sortOrder: z.number().int().default(0),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Paper = z.infer<typeof Paper>;

export const Topic = z.object({
  id: Uuid,
  courseId: Uuid,
  paperId: Uuid.nullable(),
  parentTopicId: Uuid.nullable(), // self-ref => syllabus tree
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  weight: z.number().min(0).max(1).nullable(), // exam weighting
  sortOrder: z.number().int().default(0),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Topic = z.infer<typeof Topic>;

export const Lesson = z.object({
  id: Uuid,
  topicId: Uuid,
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  body: z.string().nullable(), // MDX/markdown
  estMinutes: z.number().int().nonnegative().nullable(),
  sortOrder: z.number().int().default(0),
  status: ContentStatus.default('draft'),
  locale: Locale.default('en'),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Lesson = z.infer<typeof Lesson>;

// ---- questions + authoring ----
export const Question = z.object({
  id: Uuid,
  topicId: Uuid,
  courseId: Uuid,
  classLevel: ClassLevel,
  stem: z.string(),
  options: z.array(z.string()).min(2),
  answerIndex: z.number().int().nonnegative(),
  explanation: z.string(),
  difficulty: Difficulty.default('medium'),
  difficultyValue: z.number().int().min(1).max(5).default(3),
  tags: z.array(z.string()).default([]),
  /**
   * The concept this question checks — anchors it to the lesson beat that teaches
   * that concept so the engine places the check after the right beat (audit S3).
   * Derived from a `concept:<key>` entry in `tags` (no DB migration); null/absent
   * falls back to positional placement.
   */
  conceptTag: z.string().nullable().optional(),
  verificationStatus: VerificationStatus.default('draft'),
  verifiedBy: Uuid.nullable(),
  verifiedAt: Timestamp.nullable(),
  authorId: Uuid.nullable(),
  status: ContentStatus.default('draft'),
  locale: Locale.default('en'),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Question = z.infer<typeof Question>;

/** A learner-facing question with the answer/explanation stripped (no leak before submit). */
export const PublicQuestion = Question.omit({
  answerIndex: true,
  explanation: true,
  verifiedBy: true,
  authorId: true,
});
export type PublicQuestion = z.infer<typeof PublicQuestion>;

export const QuestionDraft = z.object({
  id: Uuid,
  questionId: Uuid.nullable(), // set once promoted to the live bank
  topicId: Uuid.nullable(),
  courseId: Uuid.nullable(),
  classLevel: ClassLevel.nullable(),
  stem: z.string(),
  options: z.array(z.string()),
  answerIndex: z.number().int().nonnegative().nullable(),
  explanation: z.string().nullable(),
  difficulty: Difficulty.nullable(),
  tags: z.array(z.string()).default([]),
  reviewStatus: ReviewStatus.default('pending'),
  reviewerId: Uuid.nullable(),
  reviewerNotes: z.string().nullable(),
  authorId: Uuid.nullable(),
  aiGenerated: z.boolean().default(false),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type QuestionDraft = z.infer<typeof QuestionDraft>;

// ---- practice + learning state ----
export const Attempt = z.object({
  id: Uuid,
  userId: Uuid,
  questionId: Uuid,
  examAttemptId: Uuid.nullable(),
  tutorSessionId: Uuid.nullable(),
  context: AttemptContext,
  selectedIndex: z.number().int().nullable(),
  isCorrect: z.boolean(),
  timeMs: z.number().int().nonnegative().nullable(),
  createdAt: Timestamp,
});
export type Attempt = z.infer<typeof Attempt>;

export const SrsCard = z.object({
  id: Uuid,
  userId: Uuid,
  questionId: Uuid,
  ease: z.number().default(2.5),
  intervalDays: z.number().int().nonnegative().default(0),
  dueDate: DateOnly,
  reps: z.number().int().nonnegative().default(0),
  lapses: z.number().int().nonnegative().default(0),
  lastGrade: z.number().int().min(0).max(5).nullable(),
  lastReviewedAt: Timestamp.nullable(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type SrsCard = z.infer<typeof SrsCard>;

export const Mastery = z.object({
  id: Uuid,
  userId: Uuid,
  topicId: Uuid,
  score: Score100.default(0),
  attemptsCount: z.number().int().nonnegative().default(0),
  lastPracticedAt: Timestamp.nullable(),
  updatedAt: Timestamp,
});
export type Mastery = z.infer<typeof Mastery>;

export const ExamAttempt = z.object({
  id: Uuid,
  userId: Uuid,
  courseId: Uuid,
  paperId: Uuid.nullable(),
  status: ExamAttemptStatus.default('in_progress'),
  totalQuestions: z.number().int().nonnegative(),
  correctCount: z.number().int().nonnegative().default(0),
  score: z.number().min(0).max(1).nullable(),
  passMark: z.number().min(0).max(1).default(0.65),
  passed: z.boolean().nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  startedAt: Timestamp,
  submittedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});
export type ExamAttempt = z.infer<typeof ExamAttempt>;

// ---- tutor + RAG ----
export const TutorSession = z.object({
  id: Uuid,
  userId: Uuid,
  courseId: Uuid.nullable(),
  topicId: Uuid.nullable(),
  mode: TutorMode.default('live'),
  title: z.string().nullable(),
  messageCount: z.number().int().nonnegative().default(0),
  tokensUsed: z.number().int().nonnegative().default(0),
  startedAt: Timestamp,
  endedAt: Timestamp.nullable(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type TutorSession = z.infer<typeof TutorSession>;

export const TutorMessage = z.object({
  id: Uuid,
  sessionId: Uuid,
  role: TutorRole,
  content: z.string(),
  assessment: TutorAssessment.nullable(),
  tokens: z.number().int().nonnegative().nullable(),
  createdAt: Timestamp,
});
export type TutorMessage = z.infer<typeof TutorMessage>;

/** The persisted qualitative per-user learner model (§4.1). Per-topic numeric mastery is in Mastery. */
export const LearnerModel = z.object({
  id: Uuid,
  userId: Uuid,
  misconceptions: z.array(z.string()).default([]),
  errorPatterns: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  pace: z.string().nullable(),
  affect: z.string().nullable(),
  summary: z.string().nullable(),
  updatedAt: Timestamp,
});
export type LearnerModel = z.infer<typeof LearnerModel>;

/** A curated, human-verified RAG chunk. The embedding vector is server-only and omitted here. */
export const KbChunk = z.object({
  id: Uuid,
  sourceType: KbSourceType,
  sourceId: Uuid.nullable(),
  courseId: Uuid.nullable(),
  topicId: Uuid.nullable(),
  classLevel: ClassLevel.nullable(),
  title: z.string().nullable(),
  content: z.string(),
  tokenCount: z.number().int().nonnegative().nullable(),
  metadata: z.record(z.unknown()).default({}),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type KbChunk = z.infer<typeof KbChunk>;

// ---- commerce ----
export const Enrollment = z.object({
  id: Uuid,
  userId: Uuid,
  courseId: Uuid,
  source: EnrollmentSource,
  active: z.boolean().default(true),
  grantedAt: Timestamp,
  expiresAt: Timestamp.nullable(),
  passGuaranteeUntil: DateOnly.nullable(), // access-until-you-pass tracking (§5.13)
  createdAt: Timestamp,
});
export type Enrollment = z.infer<typeof Enrollment>;

export const Subscription = z.object({
  id: Uuid,
  userId: Uuid,
  tier: SubscriptionTier,
  status: SubscriptionStatus,
  stripeCustomerId: z.string().nullable(),
  stripeSubscriptionId: z.string().nullable(),
  priceId: z.string().nullable(),
  currentPeriodEnd: Timestamp.nullable(),
  cancelAtPeriodEnd: z.boolean().default(false),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Subscription = z.infer<typeof Subscription>;

// ---- B2B ----
export const Organization = z.object({
  id: Uuid,
  name: z.string(),
  slug: z.string(),
  ownerId: Uuid,
  billingEmail: z.string().email().nullable(),
  stripeCustomerId: z.string().nullable(),
  seatsTotal: z.number().int().nonnegative().default(0),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Organization = z.infer<typeof Organization>;

export const OrgMember = z.object({
  id: Uuid,
  organizationId: Uuid,
  userId: Uuid.nullable(),
  invitedEmail: z.string().email().nullable(),
  role: MemberRole.default('member'),
  status: OrgMemberStatus.default('invited'),
  joinedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});
export type OrgMember = z.infer<typeof OrgMember>;

export const Seat = z.object({
  id: Uuid,
  organizationId: Uuid,
  assignedTo: Uuid.nullable(),
  status: SeatStatus.default('available'),
  assignedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});
export type Seat = z.infer<typeof Seat>;

// ---- growth + analytics ----
export const StudyDay = z.object({
  id: Uuid,
  userId: Uuid,
  day: DateOnly,
  minutes: z.number().int().nonnegative().default(0),
  questionsAnswered: z.number().int().nonnegative().default(0),
  xp: z.number().int().nonnegative().default(0),
  createdAt: Timestamp,
});
export type StudyDay = z.infer<typeof StudyDay>;

/** Self-reported real exam outcomes — the north-star metric + marketing proof (§5.14). */
export const PassReport = z.object({
  id: Uuid,
  userId: Uuid,
  courseId: Uuid.nullable(),
  classLevel: ClassLevel,
  examDate: DateOnly.nullable(),
  passed: z.boolean(),
  score: Score100.nullable(),
  jurisdiction: z.string().nullable(),
  verified: z.boolean().default(false),
  notes: z.string().nullable(),
  createdAt: Timestamp,
});
export type PassReport = z.infer<typeof PassReport>;

export const Referral = z.object({
  id: Uuid,
  referrerId: Uuid,
  code: z.string(),
  referredEmail: z.string().email().nullable(),
  referredUserId: Uuid.nullable(),
  status: ReferralStatus.default('pending'),
  rewardGranted: z.boolean().default(false),
  createdAt: Timestamp,
});
export type Referral = z.infer<typeof Referral>;

export const EmailSubscriber = z.object({
  id: Uuid,
  email: z.string().email(),
  userId: Uuid.nullable(),
  source: z.string().nullable(),
  locale: Locale.default('en'),
  status: EmailStatus.default('pending'),
  tags: z.array(z.string()).default([]),
  confirmedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});
export type EmailSubscriber = z.infer<typeof EmailSubscriber>;

export const UserNote = z.object({
  id: Uuid,
  userId: Uuid,
  kind: NoteKind,
  topicId: Uuid.nullable(),
  questionId: Uuid.nullable(),
  title: z.string().nullable(),
  body: z.string().nullable(),
  front: z.string().nullable(), // flashcard front
  back: z.string().nullable(), // flashcard back
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type UserNote = z.infer<typeof UserNote>;
