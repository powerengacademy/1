'use server';

import { isSupabaseConfigured } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { sendEmail } from '@/lib/email/send';
import { reportServerError } from '@/lib/monitoring/report';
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
  } catch (e) {
    // The db helpers throw on any postgrest { error }; this is the live
    // "position didn't save" path — log it (the client retries on next change).
    reportServerError(e, { boundary: 'lesson-progress/saveLessonPosition' });
    return { ok: false };
  }
}

function positionSummary(p: PersistedPhase): string {
  return `${p.phase} (step ${p.stepIndex}, practice ${p.practiceIndex}, mastery ${p.masteryIndex})`;
}

/**
 * The paper trail for a "never reset a learner" repair (see
 * lesson-resume.repairToCurrentFlow): a content edit shifted this lesson's
 * flow shape while the learner had a saved position in it, so the resumed
 * position was clamped to the nearest valid slot instead of restarting them.
 * Internal-only — the learner is never emailed. Best-effort: never throws,
 * never blocks the UI, and is a silent no-op when email isn't configured.
 */
export async function reportLessonPositionRepair(input: {
  objectiveId: string;
  objectiveTitle: string;
  lessonId: string | null;
  before: PersistedPhase;
  after: PersistedPhase;
}): Promise<{ ok: boolean }> {
  if (!serverEnv.OPS_ALERT_EMAIL) return { ok: true };
  try {
    const user = await getCachedUser();
    await sendEmail({
      to: serverEnv.OPS_ALERT_EMAIL,
      subject: `Lesson position repaired — ${input.objectiveTitle}`,
      html: `
        <p>A saved lesson position no longer matched its current content (a content edit shifted the flow) and was repaired instead of reset.</p>
        <ul>
          <li><strong>Learner:</strong> ${user?.email ?? 'unknown'} (${user?.id ?? 'unknown'})</li>
          <li><strong>Objective:</strong> ${input.objectiveTitle} (${input.objectiveId})</li>
          <li><strong>Lesson row:</strong> ${input.lessonId ?? 'none'}</li>
          <li><strong>Before:</strong> ${positionSummary(input.before)}</li>
          <li><strong>After (repaired):</strong> ${positionSummary(input.after)}</li>
          <li><strong>When:</strong> ${new Date().toISOString()}</li>
        </ul>
      `,
    });
    return { ok: true };
  } catch (err) {
    reportServerError(err, { boundary: 'lesson-progress/reportLessonPositionRepair', objectiveId: input.objectiveId });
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
  } catch (e) {
    reportServerError(e, { boundary: 'lesson-progress/clearLessonPosition' });
    return { ok: false };
  }
}
