import { selectSingleRowStrict, upsertRows } from '@/modules/auth/db';
import { lessonPositionFromRow, type PersistedPhase } from './lesson-resume';

/**
 * @module modules/learning/lesson-progress-db
 * Pure DB layer for the guided lesson's cross-device resume position (mirrors
 * modules/practice/persistence-db): functions take any authed Supabase client +
 * the user id, so they run from server actions AND integration tests. One
 * `lesson_progress` row per (user, objective/topic), RLS-scoped to the owner.
 */

/** Structural minimum so both the server client and a plain supabase-js client fit. */
type DbClient = { from: (table: string) => unknown };

/** Terminal marker written on completion — RLS grants no DELETE (see 0035). */
const DONE_POSITION: PersistedPhase = {
  phase: 'done',
  stepIndex: 0,
  practiceIndex: 0,
  masteryIndex: 0,
  masteryCorrect: 0,
  lessonCorrect: 0,
  lessonAnswered: 0,
  lessonId: null,
};

/** Upsert the learner's current in-lesson position for one objective. */
export async function persistLessonPosition(
  supabase: DbClient,
  userId: string,
  topicId: string,
  position: PersistedPhase,
  nowIso: string,
): Promise<void> {
  await upsertRows(
    supabase,
    'lesson_progress',
    [
      {
        user_id: userId,
        topic_id: topicId,
        lesson_id: position.lessonId,
        phase: position.phase,
        step_index: position.stepIndex,
        practice_index: position.practiceIndex,
        mastery_index: position.masteryIndex,
        mastery_correct: position.masteryCorrect,
        lesson_correct: position.lessonCorrect,
        lesson_answered: position.lessonAnswered,
        updated_at: nowIso,
      },
    ],
    { onConflict: 'user_id,topic_id' },
  );
}

/**
 * Mark one objective's lesson finished. Writes the terminal 'done' marker
 * (RLS has no DELETE policy); the resume layer treats 'done' as "nothing to
 * resume", so a revisit on any device starts fresh.
 */
export async function completeLessonPosition(
  supabase: DbClient,
  userId: string,
  topicId: string,
  nowIso: string,
): Promise<void> {
  await persistLessonPosition(supabase, userId, topicId, DONE_POSITION, nowIso);
}

/**
 * The learner's saved RESUMABLE position for one objective — null when there is
 * none, the row is the terminal 'done' marker, or the row fails validation.
 * THROWS on a read failure (strict single-row) so the caller can distinguish
 * "no saved position" from "couldn't read it" — treating a failed read as
 * "start fresh" is the caller's deliberate, caught degradation.
 */
export async function loadLessonPosition(
  supabase: DbClient,
  userId: string,
  topicId: string,
): Promise<PersistedPhase | null> {
  const row = await selectSingleRowStrict(supabase, 'lesson_progress', [
    { column: 'user_id', value: userId },
    { column: 'topic_id', value: topicId },
  ]);
  const position = row ? lessonPositionFromRow(row) : null;
  return position && position.phase !== 'done' ? position : null;
}
