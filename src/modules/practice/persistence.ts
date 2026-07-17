'use server';

import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import type { SrsGrade } from '@/contracts';
import {
  floorMasteryOnLessonPass,
  intakeReviewCard,
  persistFlashcardRating,
  persistPracticeAnswer,
  persistReview,
  type PracticeAnswerInput,
  type ReviewInput,
} from './persistence-db';
import { SAMPLE_QUESTIONS } from './sample-bank';

/**
 * Server actions that persist study progress to Supabase under RLS. Called from
 * the client runners after each answer/review so progress reloads across
 * sessions and devices. Demo (in-memory sample) content is never persisted — its
 * ids are not in the DB — so callers pass `isSample`.
 */

/** local YYYY-MM-DD, matching the dashboard's streak reference day. */
function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function recordPracticeAnswer(
  input: PracticeAnswerInput & { isSample: boolean },
): Promise<{ ok: boolean; sessionExpired?: boolean; masteryScore?: number }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false, sessionExpired: true };
  try {
    const supabase = createClient();
    const { masteryScore } = await persistPracticeAnswer(
      supabase,
      user.id,
      input,
      new Date().toISOString(),
      todayLocal(),
    );
    return { ok: true, masteryScore };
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
      todayLocal(),
    );
    return {
      ok: true,
      correct: r.correct,
      answerIndex: r.answerIndex,
      explanation: r.explanation,
      masteryScore: r.masteryScore,
    };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/checkPracticeAnswer' });
    return { ok: false, correct: false, answerIndex: null, explanation: null };
  }
}

export async function recordReview(
  input: ReviewInput & { isSample: boolean },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await persistReview(supabase, user.id, input, new Date().toISOString(), todayLocal());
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
      todayLocal(),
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
 * demonstrated mastery immediately (see floorMasteryOnLessonPass).
 */
export async function recordLessonMastered(
  input: { topicId: string; isSample: boolean },
): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await floorMasteryOnLessonPass(supabase, user.id, input.topicId, new Date().toISOString());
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
    await intakeReviewCard(supabase, user.id, input.questionId, todayLocal(), new Date().toISOString());
    return { ok: true };
  } catch (e) {
    reportServerError(e, { boundary: 'practice/recordMissedForReview' });
    return { ok: false };
  }
}
