'use server';

import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { completeLessonPosition, persistLessonPosition } from './lesson-progress-db';
import { sanitizeLessonPosition, type PersistedPhase } from './lesson-resume';

/**
 * Server actions that persist the guided lesson's in-lesson position to
 * Supabase under RLS (mirrors modules/practice/persistence). Called by
 * LessonRunner on every (debounced) position change so a lesson resumes
 * mid-flow on any device. Best-effort: failures return { ok: false } and never
 * block the lesson. Demo (in-memory sample) content is never persisted — its
 * ids are not in the DB — so callers pass `isSample`.
 */

export async function saveLessonPosition(input: {
  objectiveId: string;
  position: PersistedPhase;
  isSample: boolean;
}): Promise<{ ok: boolean; sessionExpired?: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  // The position arrives from the client — revalidate so a forged/corrupt
  // payload can never hit the table's CHECK constraints.
  const position = sanitizeLessonPosition(input.position);
  if (!position) return { ok: false };
  const user = await getCachedUser();
  if (!user) return { ok: false, sessionExpired: true };
  try {
    const supabase = createClient();
    await persistLessonPosition(
      supabase,
      user.id,
      input.objectiveId,
      position,
      new Date().toISOString(),
    );
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Mark the lesson finished (terminal 'done' marker) so no device offers a resume. */
export async function clearLessonPosition(input: {
  objectiveId: string;
  isSample: boolean;
}): Promise<{ ok: boolean }> {
  if (input.isSample || !isSupabaseConfigured) return { ok: true };
  const user = await getCachedUser();
  if (!user) return { ok: false };
  try {
    const supabase = createClient();
    await completeLessonPosition(supabase, user.id, input.objectiveId, new Date().toISOString());
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
