'use server';

import { revalidatePath } from 'next/cache';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { captureServerEventLazy } from '@/lib/analytics/capture-lazy';
import type { SrsGrade } from '@/contracts';
import {
  floorMasteryOnLessonPass,
  intakeLessonPassReviewCards,
  intakeReviewCard,
  persistFlashcardRating,
  persistPracticeAnswer,
  persistReview,
  type PracticeAnswerInput,
  type ReviewGradeInput,
} from './persistence-db';
import { SAMPLE_QUESTIONS } from './sample-bank';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

/**
 * Server actions that persist study progress to Supabase under RLS. Called from
 * the client runners after each answer/review so progress reloads across
 * sessions and devices. Demo (in-memory sample) content is never persisted — its
 * ids are not in the DB — so callers pass `isSample`.
 */

/** The learner's own calendar day (YYYY-MM-DD) from their stored timezone —
 *  the ONE reference day for study_days/streaks/SRS here (lib/dates). Falls
 *  back to UTC until the client has synced a timezone. */
async function userToday(supabase: ReturnType<typeof createClient>, userId: string): Promise<string> {
  return todayInTimeZone(resolveUserTimeZone(await loadUserTimeZone(supabase, userId)));
}

/**
 * Invalidate the progress-reading surfaces after a state-changing moment.
 * Without this, Next's client router cache (including <Link> prefetches made
 * BEFORE the mutation landed) serves a pre-mutation map — live report: "just
 * finished an objective and it didn't turn green or change at all". Scoped to
 * gate-pass / review / grade moments, not every answer (per-answer EMA drift
 * is covered by the cache's own 30s staleness window; the acute bug is a
 * milestone not showing). try/catch: cache invalidation must never fail a
 * save (and next/cache throws outside a request context, e.g. under vitest).
 */
function bustProgressCaches(): void {
  try {
    revalidatePath('/learn', 'layout'); // the map AND lesson pages (resume/done state)
    revalidatePath('/dashboard');
    revalidatePath('/curriculum');
  } catch {
    // Outside a request scope (tests) — nothing to invalidate.
  }
}

export async function recordPracticeAnswer(
  input: PracticeAnswerInput & { isSample: boolean },
): Promise<{ ok: boolean; sessionExpired?: boolean; masteryScore?: number; certainWrong?: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false, sessionExpired: true };
  try {
    const supabase = createClient();
    const { masteryScore, certainWrong, correct } = await persistPracticeAnswer(
      supabase,
      user.id,
      input,
      new Date().toISOString(),
      await userToday(supabase, user.id),
    );
    // Server-authoritative engagement telemetry: emitted HERE, from the path
    // that persisted the attempt row, so the founder's activation math can't be
    // forged by a scripted client (the /api/analytics bridge drops this event).
    // captureServerEventLazy is total (never throws) — it can't fail the save.
    await captureServerEventLazy({
      event: 'practice_answered',
      userId: user.id,
      props: { correct, topicId: input.topicId },
    });
    return { ok: true, masteryScore, certainWrong };
  } catch (e) {
    // The db helpers throw on any postgrest { error } (they never reject on
    // their own), so this catch is the live "couldn't save" path — log it.
    reportServerError(e, { boundary: 'practice/recordPracticeAnswer' });
    return { ok: false };
  }
}

/**
 * Grade ONE practice answer SERVER-SIDE and return the result (incl. the correct answer +
 * explanation) for the reveal — so the client never receives the answer key up front. Real
 * questions are graded + persisted via persistPracticeAnswer (re-derived from the stored
 * answer_index); demo/dev questions are graded from the in-memory sample bank, never persisted.
 */
export async function checkPracticeAnswer(
  input: PracticeAnswerInput & { isSample: boolean },
): Promise<{
  ok: boolean;
  correct: boolean;
  answerIndex: number | null;
  explanation: string | null;
  masteryScore?: number;
  sessionExpired?: boolean;
  /** True when the learner was confident AND wrong (calibration signal). */
  certainWrong?: boolean;
  /** True when this answer counted in full (never seen, or faded): Cold Read. */
  coldRead?: boolean;
}> {
  if (input.isSample || !isSupabaseConfigured) {
    const s = SAMPLE_QUESTIONS.find((q) => q.id === input.questionId);
    const answerIndex = s ? s.answerIndex : null;
    return {
      ok: true,
      correct: answerIndex !== null && input.selectedIndex === answerIndex,
      answerIndex,
      explanation: s?.explanation ?? null,
    };
  }
  const user = await getCachedUser();
  if (!user) {
    return { ok: false, sessionExpired: true, correct: false, answerIndex: null, explanation: null };
  }
  try {
    const supabase = createClient();
    const r = await persistPracticeAnswer(
      supabase,
      user.id,
      input,
      new Date().toISOString(),
      await userToday(supabase, user.id),
    );
    // Server-authoritative practice_answered — see recordPracticeAnswer.
    await captureServerEventLazy({
      event: 'practice_answered',
      userId: user.id,
      props: { correct: r.correct, topicId: input.topicId },
    });
    return {
      ok: true,
      correct: r.correct,
      answerIndex: r.answerIndex,
      explanation: r.explanation,
      masteryScore: r.masteryScore,
      certainWrong: r.certainWrong,
      coldRead: r.coldRead,
    };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/checkPracticeAnswer' });
    return { ok: false, correct: false, answerIndex: null, explanation: null };
  }
}

/**
 * Persist one /review self-rating. The client sends ONLY
 * { questionId, grade, selectedIndex } — the card's schedule state lives
 * server-side and the MCQ answer is re-graded there (see persistReview).
 */
export async function recordReview(
  input: ReviewGradeInput & { isSample: boolean },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await persistReview(supabase, user.id, input, new Date().toISOString(), await userToday(supabase, user.id));
    bustProgressCaches();
    return { ok: true };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/recordReview' });
    return { ok: false };
  }
}

/**
 * Persist a Cards-mode flashcard self-rating (SM-2). Loads the card's current
 * state server-side, so the client only sends the questionId + grade. Demo
 * content is never persisted (ids aren't in the DB).
 */
export async function recordFlashcardRating(
  input: { questionId: string; topicId: string; grade: SrsGrade; isSample: boolean },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await persistFlashcardRating(
      supabase,
      user.id,
      { questionId: input.questionId, topicId: input.topicId, grade: input.grade },
      new Date().toISOString(),
      await userToday(supabase, user.id),
    );
    return { ok: true };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/recordFlashcardRating' });
    return { ok: false };
  }
}

/**
 * Record that the learner PASSED a guided lesson's mastery gate: floors the
 * objective's mastery at solid so the map/dashboard/readiness reflect the
 * demonstrated mastery immediately (see floorMasteryOnLessonPass), and intakes
 * the questions answered correctly into the review queue (due 5 days out; a
 * miss intakes due tomorrow) so first-attempt-correct material is really
 * "locked in your review queue" too (see intakeLessonPassReviewCards).
 */
export async function recordLessonMastered(
  input: {
    topicId: string;
    correctQuestionIds?: string[];
    /** The mastery-gate score this pass (masteryCorrect of masteryTotal). When
     *  given, the persisted mastery floors to a level reflecting it — a PERFECT
     *  gate demonstrates mastery and floors to 100; a minimum pass floors to 80;
     *  graded between. Omitted → the plain 80 "solid" floor. */
    masteryCorrect?: number;
    masteryTotal?: number;
    isSample: boolean;
  },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    const nowIso = new Date().toISOString();
    // Floor the persistent mastery scalar to the GATE SCORE, not just "solid":
    // the lifetime EMA lags a proven-mastered objective (early misses hold it
    // down), so a learner who aces the certification should see mastery reflect
    // that. Perfect gate -> 100; minimum pass (MASTERY_PASS 0.65) -> 80; linear
    // between. The scalar still decays with neglected reviews / future misses.
    const MASTERY_PASS = 0.65;
    const ratio =
      input.masteryTotal && input.masteryTotal > 0
        ? Math.min(1, Math.max(0, input.masteryCorrect ?? 0) / input.masteryTotal)
        : MASTERY_PASS;
    const floorScore = Math.round(
      80 + Math.min(1, Math.max(0, (ratio - MASTERY_PASS) / (1 - MASTERY_PASS))) * 20,
    );
    await floorMasteryOnLessonPass(supabase, user.id, input.topicId, nowIso, floorScore);
    if (input.correctQuestionIds?.length) {
      await intakeLessonPassReviewCards(
        supabase,
        user.id,
        input.correctQuestionIds,
        await userToday(supabase, user.id),
        nowIso,
      );
    }
    // Server-authoritative engagement telemetry, emitted from the ONE server
    // path that knows a mastery-gate pass happened (this action floors the
    // mastery row). Passing the gate is both "crossed the mastery gate"
    // (mastery_passed) and "finished the lesson" (lesson_completed), so emit
    // both — the /api/analytics bridge now drops client copies of either.
    // captureServerEventLazy is total (never throws) — it can't fail the save.
    await captureServerEventLazy({
      event: 'mastery_passed',
      userId: user.id,
      props: { topicId: input.topicId },
    });
    await captureServerEventLazy({
      event: 'lesson_completed',
      userId: user.id,
      props: { topicId: input.topicId },
    });
    // The moment the map MUST reflect: the objective just turned green.
    bustProgressCaches();
    return { ok: true };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/recordLessonMastered' });
    return { ok: false };
  }
}

/** Put a missed question into the spaced-repetition queue (lesson/mastery misses). */
export async function recordMissedForReview(
  input: { questionId: string; topicId: string; isSample: boolean },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await intakeReviewCard(supabase, user.id, input.questionId, await userToday(supabase, user.id), new Date().toISOString());
    return { ok: true };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/recordMissedForReview' });
    return { ok: false };
  }
}
