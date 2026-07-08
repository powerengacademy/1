import { SM2, type ExamAnswer, type ExamResult, type SrsGrade } from '@/contracts';
import { insertRows, selectRows, upsertRows } from '@/modules/auth/db';
import { updateMastery } from './adaptive/mastery';
import { scheduleSrsReview } from './srs/scheduler';

/**
 * @module modules/practice/persistence-db
 * The REAL persistence write-path (CLAUDE.md §5). Pure DB functions that take any
 * authed Supabase client + the user id, so they work from server actions/route
 * handlers AND from integration tests (no next/headers, no 'server-only'). Every
 * practice answer, mastery update, SRS schedule, exam result, and study-day
 * progress is written here so it reloads across sessions and devices.
 *
 * These reference content rows (questions/topics/courses) by FK, so they only run
 * for the REAL verified bank — never the in-memory demo set (whose ids are not in
 * the DB). Callers gate on `isSample`.
 */

/** Structural minimum so both the server client and a plain supabase-js client fit. */
type DbClient = { from: (table: string) => unknown };

/** Add `days` to a YYYY-MM-DD date, returning YYYY-MM-DD (UTC-safe). */
export function addDaysIso(today: string, days: number): string {
  const d = new Date(`${today}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d.toISOString().slice(0, 10);
}

/**
 * SRS intake: create a review card for a missed question, due tomorrow, ONLY if
 * one does not already exist (ignoreDuplicates never resets a card with
 * progress). The seed the SM-2 review loop needs — without it the review queue
 * can never fill (CLAUDE.md §5.6).
 */
export async function intakeReviewCard(
  supabase: DbClient,
  userId: string,
  questionId: string,
  today: string,
  nowIso: string,
): Promise<void> {
  await upsertRows(
    supabase,
    'srs_cards',
    [
      {
        user_id: userId,
        question_id: questionId,
        ease: SM2.DEFAULT_EASE,
        interval_days: 0,
        due_date: addDaysIso(today, 1),
        reps: 0,
        lapses: 0,
        last_grade: null,
        last_reviewed_at: null,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,question_id', ignoreDuplicates: true },
  );
}

/**
 * If a review card already EXISTS for this question, a practice/lesson answer
 * is a real recall event for it too — reschedule it via SM-2 (correct ~ grade 4
 * "Good", incorrect ~ grade 1 "Missed", matching the flashcard rating scale)
 * instead of leaving its due_date untouched. Before this, only the dedicated
 * /review flow ever advanced an existing card, so a learner could answer a
 * stale overdue question correctly here and it would keep showing as due —
 * "needs review" on the course map, and a live decay penalty on mastery
 * (effectiveMastery) — even though they'd just demonstrated recall of it.
 * No existing card + correct: no-op (unchanged). No existing card + incorrect:
 * intake a new one due tomorrow (unchanged).
 */
export async function syncReviewCardOnPracticeAnswer(
  supabase: DbClient,
  userId: string,
  questionId: string,
  correct: boolean,
  nowIso: string,
  today: string,
): Promise<void> {
  const rows = await selectRows(supabase, 'srs_cards', { eq: { column: 'user_id', value: userId } });
  const card = rows.find((r) => r.question_id === questionId);
  if (!card) {
    if (!correct) await intakeReviewCard(supabase, userId, questionId, today, nowIso);
    return;
  }
  const grade: SrsGrade = correct ? 4 : 1;
  const out = scheduleSrsReview({
    ease: card.ease ?? SM2.DEFAULT_EASE,
    intervalDays: card.interval_days ?? 0,
    reps: card.reps ?? 0,
    lapses: card.lapses ?? 0,
    grade,
  });
  const dueDate = addDaysIso(today, out.dueInDays);
  await upsertRows(
    supabase,
    'srs_cards',
    [
      {
        user_id: userId,
        question_id: questionId,
        ease: out.ease,
        interval_days: out.intervalDays,
        due_date: dueDate,
        reps: out.reps,
        lapses: out.lapses,
        last_grade: grade,
        last_reviewed_at: nowIso,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,question_id' },
  );
}

/** Read-modify-write a topic's mastery from one attempt. Returns the new score. */
export async function applyMasteryDelta(
  supabase: DbClient,
  userId: string,
  topicId: string,
  correct: boolean,
  difficultyValue: number,
  nowIso: string,
): Promise<number> {
  const rows = await selectRows(supabase, 'mastery', { eq: { column: 'user_id', value: userId } });
  const existing = rows.find((r) => r.topic_id === topicId);
  const next = updateMastery({
    current: existing?.score ?? 0,
    correct,
    difficultyValue,
    attemptsCount: existing?.attempts_count ?? 0,
  });
  await upsertRows(
    supabase,
    'mastery',
    [
      {
        user_id: userId,
        topic_id: topicId,
        score: next.score,
        attempts_count: next.attemptsCount,
        last_practiced_at: nowIso,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,topic_id' },
  );
  return next.score;
}

/**
 * Passing a guided lesson's MASTERY GATE is demonstrated mastery (CLAUDE.md §4:
 * advance only on demonstrated mastery) — but the mastery scalar is an EMA of
 * every answer including early struggles, so a learner could finish the lesson,
 * pass the gate, and still sit at e.g. 66: the course map stayed orange, the
 * readiness needle barely moved, and the lesson's own "mastered" summary
 * contradicted every other surface (reported live). Floor the score at solid
 * (80, = bands.SOLID_MASTERY) and the sample count at 5 (= bands.MIN_SAMPLE,
 * literals here to avoid a practice->learning import cycle) so all surfaces
 * move together the moment mastery is demonstrated. Never lowers anything.
 */
export async function floorMasteryOnLessonPass(
  supabase: DbClient,
  userId: string,
  topicId: string,
  nowIso: string,
): Promise<void> {
  const rows = await selectRows(supabase, 'mastery', { eq: { column: 'user_id', value: userId } });
  const existing = rows.find((r) => r.topic_id === topicId);
  const score = Math.max(existing?.score ?? 0, 80);
  const attempts = Math.max(existing?.attempts_count ?? 0, 5);
  if (existing && existing.score >= score && existing.attempts_count >= attempts) return;
  await upsertRows(
    supabase,
    'mastery',
    [
      {
        user_id: userId,
        topic_id: topicId,
        score,
        attempts_count: attempts,
        last_practiced_at: nowIso,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,topic_id' },
  );
}

/**
 * Increment today's study_days row (drives streak + study-progress + totals).
 * NOTE: read-modify-write, not atomic — two writes landing in the same instant
 * for one user could lose an increment. Acceptable for v1 (a learner's answers
 * are spaced by interaction); the durable fix is a Postgres atomic-increment
 * upsert (questions_answered = study_days.questions_answered + EXCLUDED.…) via an
 * RPC/migration when write concurrency actually matters. Same caveat for
 * applyMasteryDelta below.
 */
export async function bumpStudyDay(
  supabase: DbClient,
  userId: string,
  today: string,
  delta: { questions: number; minutes: number; xp: number },
): Promise<void> {
  const rows = await selectRows(supabase, 'study_days', {
    eq: { column: 'user_id', value: userId },
  });
  const existing = rows.find((r) => r.day === today);
  await upsertRows(
    supabase,
    'study_days',
    [
      {
        user_id: userId,
        day: today,
        questions_answered: (existing?.questions_answered ?? 0) + delta.questions,
        minutes: (existing?.minutes ?? 0) + delta.minutes,
        xp: (existing?.xp ?? 0) + delta.xp,
      },
    ],
    { onConflict: 'user_id,day' },
  );
}

export interface PracticeAnswerInput {
  questionId: string;
  topicId: string;
  selectedIndex: number;
  isCorrect: boolean;
  difficultyValue: number;
  timeMs?: number | null;
}

/**
 * Persist one practice answer: the attempt, the mastery update, and study progress.
 * SERVER-AUTHORITATIVE: the grade is RE-DERIVED from the stored answer_index, never the
 * client-supplied isCorrect — so a forged isCorrect cannot inflate mastery / readiness / SRS.
 */
export async function persistPracticeAnswer(
  supabase: DbClient,
  userId: string,
  input: PracticeAnswerInput,
  nowIso: string,
  today: string,
): Promise<{
  masteryScore: number;
  correct: boolean;
  answerIndex: number | null;
  explanation: string | null;
}> {
  // Re-grade against the stored answer_index (the user is entitled to the served question,
  // so RLS returns its row incl. answer_index). Fall back to the client value only if the
  // row is unreadable (e.g. a founder-preview draft), where forgery is not a concern.
  const qRows = await selectRows(supabase, 'questions', {
    eq: { column: 'id', value: input.questionId },
  });
  const q = qRows[0] as
    | { answer_index?: number; topic_id?: string; difficulty_value?: number; explanation?: string }
    | undefined;
  const correct =
    q && typeof q.answer_index === 'number'
      ? input.selectedIndex === q.answer_index
      : input.isCorrect;
  const topicId = (q?.topic_id as string | undefined) ?? input.topicId;
  const difficultyValue =
    typeof q?.difficulty_value === 'number' ? q.difficulty_value : input.difficultyValue;

  await insertRows(supabase, 'attempts', [
    {
      user_id: userId,
      question_id: input.questionId,
      context: 'practice',
      selected_index: input.selectedIndex,
      is_correct: correct,
      time_ms: input.timeMs ?? null,
    },
  ]);
  const masteryScore = await applyMasteryDelta(supabase, userId, topicId, correct, difficultyValue, nowIso);
  await bumpStudyDay(supabase, userId, today, {
    questions: 1,
    minutes: 1,
    xp: correct ? 10 : 2,
  });
  // A missed practice question enters the spaced-repetition queue (SRS intake);
  // an existing card for this question is rescheduled either way.
  await syncReviewCardOnPracticeAnswer(supabase, userId, input.questionId, correct, nowIso, today);
  return {
    masteryScore,
    correct,
    answerIndex: typeof q?.answer_index === 'number' ? q.answer_index : null,
    explanation: q?.explanation ?? null,
  };
}

export interface ReviewInput {
  questionId: string;
  topicId: string;
  grade: SrsGrade;
  isCorrect: boolean;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
}

/** Persist one SRS review: the new SM-2 schedule, the attempt, and study progress. */
export async function persistReview(
  supabase: DbClient,
  userId: string,
  input: ReviewInput,
  nowIso: string,
  today: string,
): Promise<{ dueInDays: number; dueDate: string }> {
  const out = scheduleSrsReview({
    ease: input.ease,
    intervalDays: input.intervalDays,
    reps: input.reps,
    lapses: input.lapses,
    grade: input.grade,
  });
  const dueDate = addDaysIso(today, out.dueInDays);
  await upsertRows(
    supabase,
    'srs_cards',
    [
      {
        user_id: userId,
        question_id: input.questionId,
        ease: out.ease,
        interval_days: out.intervalDays,
        due_date: dueDate,
        reps: out.reps,
        lapses: out.lapses,
        last_grade: input.grade,
        last_reviewed_at: nowIso,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,question_id' },
  );
  await insertRows(supabase, 'attempts', [
    {
      user_id: userId,
      question_id: input.questionId,
      context: 'srs',
      selected_index: null,
      is_correct: input.isCorrect,
      time_ms: null,
    },
  ]);
  await bumpStudyDay(supabase, userId, today, {
    questions: 1,
    minutes: 1,
    xp: input.isCorrect ? 8 : 2,
  });
  return { dueInDays: out.dueInDays, dueDate };
}

/**
 * Build the SM-2 ReviewInput for a flashcard rating from the card's CURRENT state
 * (or defaults for a never-seen card). Pure + unit-tested. grade < 3 = a lapse
 * (not recalled), >= 3 = recalled — the standard SM-2 split.
 */
export function buildFlashcardReviewInput(
  questionId: string,
  topicId: string,
  grade: SrsGrade,
  card: { ease?: number; interval_days?: number; reps?: number; lapses?: number } | undefined,
): ReviewInput {
  return {
    questionId,
    topicId,
    grade,
    isCorrect: grade >= 3,
    ease: card?.ease ?? SM2.DEFAULT_EASE,
    intervalDays: card?.interval_days ?? 0,
    reps: card?.reps ?? 0,
    lapses: card?.lapses ?? 0,
  };
}

/**
 * Persist a Cards-mode flashcard rating: load the question's current SRS card
 * (defaults if new), apply SM-2, and upsert via persistReview — so a deck studied
 * in Cards mode actually schedules and reloads, instead of being silently dropped.
 */
export async function persistFlashcardRating(
  supabase: DbClient,
  userId: string,
  input: { questionId: string; topicId: string; grade: SrsGrade },
  nowIso: string,
  today: string,
): Promise<{ dueInDays: number; dueDate: string }> {
  const rows = await selectRows(supabase, 'srs_cards', { eq: { column: 'user_id', value: userId } });
  const card = rows.find((r) => r.question_id === input.questionId);
  return persistReview(
    supabase,
    userId,
    buildFlashcardReviewInput(input.questionId, input.topicId, input.grade, card),
    nowIso,
    today,
  );
}

export interface ExamSubmissionInput {
  examAttemptId: string;
  courseId: string;
  paperId: string | null;
  result: ExamResult;
  answers: ExamAnswer[];
  startedAtIso: string;
}

/** Persist a submitted exam attempt (aggregate row + study progress). */
export async function persistExamSubmission(
  supabase: DbClient,
  userId: string,
  input: ExamSubmissionInput,
  nowIso: string,
  today: string,
): Promise<void> {
  await insertRows(supabase, 'exam_attempts', [
    {
      id: input.examAttemptId,
      user_id: userId,
      course_id: input.courseId,
      paper_id: input.paperId,
      status: 'submitted',
      total_questions: input.result.total,
      correct_count: input.result.correct,
      score: input.result.score,
      pass_mark: input.result.passMark,
      passed: input.result.passed,
      duration_seconds: input.result.durationSeconds,
      answers: input.answers,
      breakdown: input.result.breakdown,
      started_at: input.startedAtIso,
      submitted_at: nowIso,
    },
  ]);
  await bumpStudyDay(supabase, userId, today, {
    questions: input.result.total,
    minutes: Math.max(1, Math.round(input.result.durationSeconds / 60)),
    xp: input.result.passed ? 50 : 15,
  });
}
