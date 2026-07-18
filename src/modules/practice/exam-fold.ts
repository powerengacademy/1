import type { ExamAnswer, ExamResult } from '@/contracts';
import type { Database } from '@/lib/supabase/database.types';
import { DbError, selectRowsStrict, selectSingleRowStrict, upsertRows } from '@/modules/auth/db';
import { updateMastery } from './adaptive/mastery';
import { intakeReviewCard } from './persistence-db';

/**
 * @module modules/practice/exam-fold
 * The ONE per-topic exam mastery fold + SRS intake shared by all three grade
 * routes (practice sim, mock paper, chapter exam), plus the idempotent-replay
 * and duration-clamp helpers those routes share. Extracted from three drifting
 * copies (audit: copy-pasted mastery fold). Like persistence-db, this takes any
 * authed structural client and never imports 'server-only', so it runs from
 * route handlers AND offline unit tests.
 *
 * WHAT IS DELIBERATELY *NOT* IN THE FOLD (route-owned, verified against all
 * three originals before extraction):
 *  - paper attribution — persistExamSubmission's `paperId` (server-derived
 *    syllabus mapping for the sim; pool.paperId for mocks; null for chapters);
 *  - the pass mark — gradeExam's options (PASS_MARK vs pool.passMark);
 *  - the paywall gate and the response shape (chapter adds the soft-gate note).
 * The fold semantics themselves were identical in all three routes (same EMA
 * seed from a STRICT scoped read, same single per-topic upsert, same
 * miss-intake due-tomorrow tier), so this function takes NO behavior flags —
 * if a route ever needs different intake behavior, add an explicit option then.
 *
 * DIFFICULTY DRIFT FIXED HERE: one copy defaulted a missing difficulty to
 * `?? 0.5`, but the contract scale is 1-5 (int, default 3 = medium —
 * contracts/entities.ts). 0.5 clamps to 1 (easiest), under-crediting every
 * correct answer and over-penalizing every miss. A missing value now folds at
 * mid-scale 3 via updateMastery's own default.
 */

/** Structural minimum so both the server client and a plain supabase-js client fit. */
type DbClient = { from: (table: string) => unknown };

/** The fields of a trusted (server-loaded) question the fold needs. */
export interface ExamFoldQuestion {
  id: string;
  topicId: string;
  answerIndex: number;
  /** 1-5 difficulty scale; missing folds at 3 (mid-scale) via updateMastery. */
  difficultyValue?: number;
}

/**
 * Fold one graded exam into per-topic mastery and intake every miss for spaced
 * review. Reads mastery ONCE (STRICT, scoped to the touched topics — a failed
 * read THROWS and aborts the fold rather than seeding every topic's score at 0),
 * accumulates the EMA per topic across the exam's questions, and upserts each
 * topic exactly once — firing per-question parallel writes would lost-update all
 * but the last and under-credit mastery.
 *
 * Returns the new score per touched topic (the chapter route's
 * `masteryByObjective`; other routes may ignore it).
 */
export async function applyExamMasteryFold(
  supabase: DbClient,
  userId: string,
  examQuestions: readonly ExamFoldQuestion[],
  answers: readonly ExamAnswer[],
  nowIso: string,
  today: string,
): Promise<Record<string, number>> {
  if (examQuestions.length === 0) return {};
  const selectedByQuestion = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));
  const masteryRows = await selectRowsStrict(supabase, 'mastery', {
    eq: { column: 'user_id', value: userId },
    in: { column: 'topic_id', values: [...new Set(examQuestions.map((q) => q.topicId))] },
  });
  const working = new Map<string, { score: number; attempts: number; touched: boolean }>();
  for (const q of examQuestions) {
    if (!working.has(q.topicId)) {
      const ex = masteryRows.find((r) => r.topic_id === q.topicId);
      working.set(q.topicId, { score: ex?.score ?? 0, attempts: ex?.attempts_count ?? 0, touched: false });
    }
    const cur = working.get(q.topicId)!;
    const selected = selectedByQuestion.get(q.id);
    // BLANKS NEVER FOLD. An unanswered question counts against the EXAM SCORE
    // (the briefing warns exactly that) but is zero evidence about knowledge —
    // folding blanks as misses let one abandoned sitting shred every touched
    // objective's mastery (live incident: a quit 2/15 chapter attempt with 13
    // blanks demoted four objectives, wiping a lesson-pass floor of 80; the
    // 87% retake could only EMA partway back). Skip mastery AND intake.
    if (selected === null || selected === undefined) continue;
    const correct = selected === q.answerIndex;
    const upd = updateMastery({
      current: cur.score,
      correct,
      difficultyValue: q.difficultyValue,
      attemptsCount: cur.attempts,
    });
    cur.score = upd.score;
    cur.attempts = upd.attemptsCount;
    cur.touched = true;
    // A miss enters the review queue due tomorrow (never resets an existing card).
    if (!correct) await intakeReviewCard(supabase, userId, q.id, today, nowIso);
  }
  // Only topics with at least one ANSWERED question write back — an all-blank
  // topic keeps its row (and last_practiced_at) exactly as it was.
  const upserts = [...working.entries()]
    .filter(([, v]) => v.touched)
    .map(([topicId, v]) => ({
      user_id: userId,
      topic_id: topicId,
      score: v.score,
      attempts_count: v.attempts,
      last_practiced_at: nowIso,
      updated_at: nowIso,
    }));
  if (upserts.length > 0) {
    await upsertRows(supabase, 'mastery', upserts, { onConflict: 'user_id,topic_id' });
  }
  const scores: Record<string, number> = {};
  for (const [topicId, v] of working) scores[topicId] = v.score;
  return scores;
}

/**
 * True when `e` is the exam_attempts PRIMARY-KEY conflict (SQLSTATE 23505) from
 * persistExamSubmission's insert — i.e. this examAttemptId was already graded
 * and persisted. Message-scoped to the exam_attempts insert so a unique
 * violation from any other write can never masquerade as a duplicate submit.
 */
export function isDuplicateExamAttempt(e: unknown): boolean {
  return (
    e instanceof DbError && e.code === '23505' && e.message.startsWith('insert exam_attempts')
  );
}

type ExamAttemptRow = Database['public']['Tables']['exam_attempts']['Row'];

/** Rebuild the graded ExamResult from a stored exam_attempts row (pure). */
export function storedExamResult(row: ExamAttemptRow): ExamResult {
  return {
    examAttemptId: row.id,
    total: row.total_questions,
    correct: row.correct_count,
    score: row.score ?? 0,
    passMark: row.pass_mark,
    passed: row.passed ?? false,
    durationSeconds: row.duration_seconds ?? 0,
    breakdown: Array.isArray(row.breakdown)
      ? (row.breakdown as unknown as ExamResult['breakdown'])
      : [],
  };
}

/**
 * The idempotent-replay read: load the STORED result for an already-persisted
 * attempt (RLS-scoped to the owner — a colliding id owned by someone else
 * resolves null). STRICT: a failed read throws into the route's catch, which
 * still returns the freshly-graded result ("never deny the learner their
 * result").
 */
export async function loadStoredExamResult(
  supabase: DbClient,
  userId: string,
  examAttemptId: string,
): Promise<ExamResult | null> {
  const row = await selectSingleRowStrict(supabase, 'exam_attempts', [
    { column: 'id', value: examAttemptId },
    { column: 'user_id', value: userId },
  ]);
  return row ? storedExamResult(row) : null;
}

/** Generous global ceiling when a route has no server-known limit (real SOPEEC
 *  papers run at most 3 h). */
export const MAX_EXAM_DURATION_SECONDS = 4 * 60 * 60;

/**
 * Client durationSeconds is ADVISORY (part of the client-forgeable-exam
 * finding): clamp to [0, min(limitSeconds, MAX_EXAM_DURATION_SECONDS)] before
 * it feeds the graded result, the derived started_at, and study-day minutes.
 * `limitSeconds` is the paper's time limit when the route knows it.
 */
export function clampExamDurationSeconds(requested: number, limitSeconds?: number): number {
  const cap = Math.min(limitSeconds ?? MAX_EXAM_DURATION_SECONDS, MAX_EXAM_DURATION_SECONDS);
  if (!Number.isFinite(requested)) return 0;
  return Math.min(Math.max(0, Math.floor(requested)), cap);
}
