import { SM2, type ExamAnswer, type ExamResult, type SrsGrade } from '@/contracts';
import { insertRows, selectSingleRowStrict, upsertRows } from '@/modules/auth/db';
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
 *
 * DUE-DATE GUARD: the full SM-2 advance applies only when the card is due or
 * overdue. A correct answer on a NOT-yet-due card is early recall — practice can
 * touch the same question daily, and advancing reps/interval each time would
 * compound the schedule far past what spacing has actually evidenced. Early
 * correct recall only refreshes last_reviewed_at. A miss lapses at any time
 * (real evidence the card isn't held).
 */
export async function syncReviewCardOnPracticeAnswer(
  supabase: DbClient,
  userId: string,
  questionId: string,
  correct: boolean,
  nowIso: string,
  today: string,
): Promise<void> {
  const card = await selectSingleRowStrict(supabase, 'srs_cards', [
    { column: 'user_id', value: userId },
    { column: 'question_id', value: questionId },
  ]);
  if (!card) {
    if (!correct) await intakeReviewCard(supabase, userId, questionId, today, nowIso);
    return;
  }
  if (correct && card.due_date > today) {
    // Early recall on a not-yet-due card: keep the schedule as-is (see doc above).
    await upsertRows(
      supabase,
      'srs_cards',
      [
        {
          user_id: userId,
          question_id: questionId,
          ease: card.ease,
          interval_days: card.interval_days,
          due_date: card.due_date,
          reps: card.reps,
          lapses: card.lapses,
          last_grade: card.last_grade,
          last_reviewed_at: nowIso,
          updated_at: nowIso,
        },
      ],
      { onConflict: 'user_id,question_id' },
    );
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

/** Read-modify-write a topic's mastery from one attempt. Returns the new score.
 *  The read is STRICT (throws on failure): treating a failed read as "no row"
 *  would seed `current: 0` and rewrite a real score toward zero. */
export async function applyMasteryDelta(
  supabase: DbClient,
  userId: string,
  topicId: string,
  correct: boolean,
  difficultyValue: number,
  nowIso: string,
): Promise<number> {
  const existing = await selectSingleRowStrict(supabase, 'mastery', [
    { column: 'user_id', value: userId },
    { column: 'topic_id', value: topicId },
  ]);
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
  // STRICT read: a failed read seeding `existing = null` would upsert 80 OVER a
  // higher real score — violating "never lowers anything".
  const existing = await selectSingleRowStrict(supabase, 'mastery', [
    { column: 'user_id', value: userId },
    { column: 'topic_id', value: topicId },
  ]);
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
  // STRICT read: a failed read here would reset today's counters to the delta.
  const existing = await selectSingleRowStrict(supabase, 'study_days', [
    { column: 'user_id', value: userId },
    { column: 'day', value: today },
  ]);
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
 * FAIL-CLOSED: if the question row cannot be resolved (read error OR no row) this THROWS —
 * it never grades from client fields and never advances mastery/SRS/study-day/XP for an
 * unresolvable questionId. Every legitimately served real question is readable by its
 * answerer under RLS (entitlement, practice sub, free-preview, or staff); the in-memory
 * demo bank never reaches here (callers gate on `isSample`).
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
  const q = await selectSingleRowStrict(supabase, 'questions', [
    { column: 'id', value: input.questionId },
  ]);
  if (!q) {
    throw new Error(`practice answer for unresolvable question ${input.questionId}`);
  }
  const correct = input.selectedIndex === q.answer_index;
  const topicId = q.topic_id;
  const difficultyValue = q.difficulty_value;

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
    answerIndex: q.answer_index,
    explanation: q.explanation,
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
  // STRICT single-row read: a failed read treated as "new card" would reset an
  // established card's schedule to the SM-2 defaults.
  const card = await selectSingleRowStrict(supabase, 'srs_cards', [
    { column: 'user_id', value: userId },
    { column: 'question_id', value: input.questionId },
  ]);
  return persistReview(
    supabase,
    userId,
    buildFlashcardReviewInput(input.questionId, input.topicId, input.grade, card ?? undefined),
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
