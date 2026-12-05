import { SM2, type ExamAnswer, type ExamResult, type SrsGrade } from '@/contracts';
import { insertRows, selectSingleRowStrict, upsertRows } from '@/modules/auth/db';
import { addDaysIso } from '@/lib/dates';
import { captureServerEventLazy } from '@/lib/analytics/capture-lazy';
import { updateMastery } from './adaptive/mastery';
import { isColdRead, masteryEvidenceWeight } from './exposure';
import { scheduleSrsReview } from './srs/scheduler';

// Day-string arithmetic lives in lib/dates (the single day-boundary module);
// re-exported here for existing importers of the scheduler's date math.
export { addDaysIso } from '@/lib/dates';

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

/**
 * SRS intake: create review cards, ONLY for questions with no card yet
 * (ignoreDuplicates never resets a card with progress). `dueInDays` sets the
 * first surfacing — 1 (tomorrow) is the miss-intake default; 0 (today) is the
 * most-urgent tier (certain-wrong misses); LESSON_PASS_INTAKE_DUE_DAYS for
 * first-correct lesson material. All intakes start in the learning phase
 * (interval 0, reps 0) — only the due date varies. The seed the SM-2 review
 * loop needs — without it the review queue can never fill (CLAUDE.md §5.6).
 */
export async function intakeReviewCards(
  supabase: DbClient,
  userId: string,
  questionIds: string[],
  today: string,
  nowIso: string,
  dueInDays = 1,
): Promise<void> {
  if (questionIds.length === 0) return;
  await upsertRows(
    supabase,
    'srs_cards',
    questionIds.map((questionId) => ({
      user_id: userId,
      question_id: questionId,
      ease: SM2.DEFAULT_EASE,
      interval_days: 0,
      due_date: addDaysIso(today, dueInDays),
      reps: 0,
      lapses: 0,
      last_grade: null,
      last_reviewed_at: null,
      updated_at: nowIso,
    })),
    { onConflict: 'user_id,question_id', ignoreDuplicates: true },
  );
}

/** Single-question intake — see intakeReviewCards. */
export async function intakeReviewCard(
  supabase: DbClient,
  userId: string,
  questionId: string,
  today: string,
  nowIso: string,
  dueInDays = 1,
): Promise<void> {
  await intakeReviewCards(supabase, userId, [questionId], today, nowIso, dueInDays);
}

/** First-correct lesson material enters review with a LONGER first interval
 *  than a miss (due 5 days out vs. tomorrow): it was just demonstrated, so the
 *  first spacing gap can afford to be wider. */
export const LESSON_PASS_INTAKE_DUE_DAYS = 5;
/** Defensive cap on one lesson-pass intake batch. */
const LESSON_PASS_INTAKE_MAX = 50;

/**
 * On a lesson mastery-gate pass, put the questions answered CORRECTLY into the
 * review queue too. Before this, only misses were intaken — first-attempt-correct
 * material never entered srs_cards, so the UI promise "locked in your review
 * queue until exam day" was false for exactly the material the learner knew.
 * New cards are due LESSON_PASS_INTAKE_DUE_DAYS out; existing cards (any prior
 * progress) are left untouched (ignoreDuplicates).
 */
export async function intakeLessonPassReviewCards(
  supabase: DbClient,
  userId: string,
  correctQuestionIds: string[],
  today: string,
  nowIso: string,
): Promise<void> {
  await intakeReviewCards(
    supabase,
    userId,
    correctQuestionIds.slice(0, LESSON_PASS_INTAKE_MAX),
    today,
    nowIso,
    LESSON_PASS_INTAKE_DUE_DAYS,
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
 *
 * CERTAIN-WRONG: `certainWrong` (the learner was confident AND wrong — the
 * costliest kind of miss, a held misconception) schedules the miss at the most
 * urgent tier: due TODAY instead of tomorrow, for both a fresh intake and an
 * existing card's lapse, so it surfaces first.
 */
export async function syncReviewCardOnPracticeAnswer(
  supabase: DbClient,
  userId: string,
  questionId: string,
  correct: boolean,
  nowIso: string,
  today: string,
  certainWrong = false,
): Promise<void> {
  const card = await selectSingleRowStrict(supabase, 'srs_cards', [
    { column: 'user_id', value: userId },
    { column: 'question_id', value: questionId },
  ]);
  if (!card) {
    if (!correct) {
      await intakeReviewCard(supabase, userId, questionId, today, nowIso, certainWrong ? 0 : 1);
    }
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
  // A certain-wrong lapse is due TODAY (most urgent), not the SM-2 lapse day.
  const dueDate = !correct && certainWrong ? today : addDaysIso(today, out.dueInDays);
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

/**
 * When this learner last answered this question (epoch ms), or null when never /
 * unknown. TOLERANT by design: it only scales how much a CORRECT answer moves
 * mastery, and on any failure we fall back to full weight (the pre-Cold-Read
 * behaviour), so a failed read can never corrupt a score.
 */
async function lastSightingMs(
  supabase: DbClient,
  userId: string,
  questionId: string,
): Promise<number | null> {
  try {
    const q = (supabase as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => {
            eq: (c: string, v: string) => {
              order?: (c: string, o: { ascending: boolean }) => {
                limit: (n: number) => PromiseLike<{ data: { created_at: string }[] | null; error: unknown }>;
              };
            };
          };
        };
      };
    })
      .from('attempts')
      .select('created_at')
      .eq('user_id', userId)
      .eq('question_id', questionId);
    if (typeof q.order !== 'function') return null;
    const { data, error } = await q.order('created_at', { ascending: false }).limit(1);
    if (error || !data?.[0]) return null;
    const ms = Date.parse(data[0].created_at);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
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
  evidenceWeight = 1,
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
    evidenceWeight,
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
  // The floor to raise mastery to on a gate pass. Defaults to 80 ("solid"); the
  // caller passes a HIGHER floor for a stronger gate score (100 for a perfect
  // gate) so acing the certification isn't capped by early-learning misses in
  // the lifetime EMA (live report: aced 5/5, path still showed 88).
  floorScore = 80,
): Promise<void> {
  // STRICT read: a failed read seeding `existing = null` would upsert the floor
  // OVER a higher real score — violating "never lowers anything".
  const existing = await selectSingleRowStrict(supabase, 'mastery', [
    { column: 'user_id', value: userId },
    { column: 'topic_id', value: topicId },
  ]);
  const score = Math.max(existing?.score ?? 0, floorScore);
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
  /** True when the learner saw a hint / the worked solution BEFORE answering —
   *  a correct answer then isn't independent recall (see persistPracticeAnswer). */
  assisted?: boolean;
  /** Pre-reveal self-reported confidence (the mastery-check widget). */
  confidence?: 'sure' | 'unsure';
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
 *
 * ASSISTED (`assisted: true`): the learner saw a hint / the worked solution before
 * answering, so a correct answer is NOT evidence of independent recall — counting it
 * would inflate mastery and push SRS schedules out on material that isn't held.
 * Assisted + correct: the attempt row is still recorded (real time on task; note the
 * attempts table has no column that could carry the flag — context enum /
 * selected_index / is_correct / time_ms only — so it is not persisted; adding one is
 * a migration, out of scope), study-day counters still bump at the participation XP
 * tier (2, not the correct-answer 10), but mastery and SRS are untouched. Assisted +
 * incorrect: a miss is a miss regardless of help — the normal lapse/intake path runs.
 *
 * CERTAIN-WRONG (`confidence: 'sure'` + wrong): the miss is intaken/lapsed at the
 * most-urgent tier (due today — see syncReviewCardOnPracticeAnswer) and the result
 * carries `certainWrong: true` so the UI can show a calibration readout.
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
  certainWrong: boolean;
  /** True when this answer was a cold read (never seen, or faded) and counted in full. */
  coldRead: boolean;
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
  const assistedCorrect = correct && input.assisted === true;
  const certainWrong = !correct && input.confidence === 'sure';
  // Cold Read: read the previous sighting BEFORE logging this one, so a correct answer
  // on a question seen recently counts as weak evidence (it may be memory).
  const nowMs = Date.parse(nowIso);
  const lastSeenMs = await lastSightingMs(supabase, userId, input.questionId);
  const priorEntry =
    lastSeenMs === null
      ? undefined
      : { seen: 1, lastSeenMs, lastCorrect: null, inMock: false };
  const coldRead = isColdRead(priorEntry, nowMs);
  const evidenceWeight = masteryEvidenceWeight(priorEntry, correct, nowMs);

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
  let masteryScore: number;
  if (assistedCorrect) {
    // No mastery EMA for assisted-correct — report the current score unchanged
    // (STRICT read, same reasoning as applyMasteryDelta's).
    const existing = await selectSingleRowStrict(supabase, 'mastery', [
      { column: 'user_id', value: userId },
      { column: 'topic_id', value: topicId },
    ]);
    masteryScore = existing?.score ?? 0;
  } else {
    masteryScore = await applyMasteryDelta(
      supabase,
      userId,
      topicId,
      correct,
      difficultyValue,
      nowIso,
      evidenceWeight,
    );
  }
  await bumpStudyDay(supabase, userId, today, {
    questions: 1,
    minutes: 1,
    xp: correct && !assistedCorrect ? 10 : 2,
  });
  // A missed practice question enters the spaced-repetition queue (SRS intake);
  // an existing card for this question is rescheduled either way. Assisted-correct
  // never touches the schedule (not independent recall).
  if (!assistedCorrect) {
    await syncReviewCardOnPracticeAnswer(
      supabase,
      userId,
      input.questionId,
      correct,
      nowIso,
      today,
      certainWrong,
    );
  }
  return {
    masteryScore,
    correct,
    answerIndex: q.answer_index,
    explanation: q.explanation,
    certainWrong,
    coldRead,
  };
}

/** The RESOLVED review state persistReviewOutcome writes from. Server-internal:
 *  ease/intervalDays/reps/lapses are always loaded from the DB (persistReview,
 *  persistFlashcardRating) — never accepted over the wire. */
export interface ReviewInput {
  questionId: string;
  topicId?: string;
  grade: SrsGrade;
  isCorrect: boolean;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  selectedIndex?: number | null;
}

/** Persist one SRS review from RESOLVED state: the new SM-2 schedule, the
 *  attempt, and study progress. Internal — wire callers go through persistReview. */
export async function persistReviewOutcome(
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
      selected_index: input.selectedIndex ?? null,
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

/** The /review wire input: the client sends ONLY these three fields — never
 *  schedule state (see persistReview). `selectedIndex` is in ORIGINAL option
 *  index space (the runner selects original indices; lib/option-order shuffles
 *  display only). */
export interface ReviewGradeInput {
  questionId: string;
  grade: SrsGrade;
  selectedIndex?: number | null;
}

/**
 * Persist one /review self-rating SERVER-AUTHORITATIVELY.
 *
 * The card's ease/interval/reps/lapses are loaded from the DB here (STRICT
 * single-row, like persistFlashcardRating) — never taken from the client. A
 * client copy is a snapshot from page load: a stale tab used to clobber a
 * fresher schedule written by practice/flashcards since then.
 *
 * If `selectedIndex` is present the MCQ answer is RE-GRADED server-side
 * (against the stored answer_index — same index space, see ReviewGradeInput; a
 * missing/unreadable question row throws, fail-closed like
 * persistPracticeAnswer). An objectively WRONG answer must never advance the
 * card as Hard/Good/Easy: any grade >= SM2.PASS_GRADE is clamped to lapse-grade
 * 1; self-aware grades 1-2 are honored as sent (they lapse anyway; only the
 * ease penalty differs). Without `selectedIndex` (pure recall rating) the grade
 * stands and correctness follows the SM-2 pass split.
 */
export async function persistReview(
  supabase: DbClient,
  userId: string,
  input: ReviewGradeInput,
  nowIso: string,
  today: string,
): Promise<{ dueInDays: number; dueDate: string }> {
  const card = await selectSingleRowStrict(supabase, 'srs_cards', [
    { column: 'user_id', value: userId },
    { column: 'question_id', value: input.questionId },
  ]);
  let grade = input.grade;
  let isCorrect = grade >= SM2.PASS_GRADE;
  if (input.selectedIndex !== null && input.selectedIndex !== undefined) {
    const q = await selectSingleRowStrict(supabase, 'questions', [
      { column: 'id', value: input.questionId },
    ]);
    if (!q) {
      throw new Error(`review rating for unresolvable question ${input.questionId}`);
    }
    isCorrect = input.selectedIndex === q.answer_index;
    if (!isCorrect && grade >= SM2.PASS_GRADE) grade = 1;
  }
  return persistReviewOutcome(
    supabase,
    userId,
    {
      questionId: input.questionId,
      grade,
      isCorrect,
      selectedIndex: input.selectedIndex ?? null,
      ease: card?.ease ?? SM2.DEFAULT_EASE,
      intervalDays: card?.interval_days ?? 0,
      reps: card?.reps ?? 0,
      lapses: card?.lapses ?? 0,
    },
    nowIso,
    today,
  );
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
 * (defaults if new), apply SM-2, and upsert via persistReviewOutcome — so a deck
 * studied in Cards mode actually schedules and reloads, instead of being
 * silently dropped.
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
  return persistReviewOutcome(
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
  // Server-authoritative exam_submitted, emitted from the ONE path every grade
  // route (full sim / mock / chapter exam) funnels through to persist the
  // attempt row — so the founder's activation telemetry can't be forged by a
  // scripted client (the /api/analytics bridge drops the event name), and the
  // mock/chapter surfaces (which never client-emitted it) are now counted too.
  // captureServerEventLazy is total (never throws) — it can't fail the grade.
  await captureServerEventLazy({
    event: 'exam_submitted',
    userId,
    props: {
      courseId: input.courseId,
      paperId: input.paperId,
      score: input.result.score,
      passed: input.result.passed,
    },
  });
}
