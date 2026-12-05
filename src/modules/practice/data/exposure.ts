import 'server-only';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { buildExposureMap, type ExposureEntry, type Sighting } from '../exposure';

/**
 * @module modules/practice/data/exposure
 * Loads the signed-in learner's question exposure (Cold Read): every answered
 * attempt (practice / review / diagnostic) plus every question that appeared in a
 * submitted mock or timed exam (those live inside exam_attempts.answers). Read under
 * RLS, so it only ever sees the caller's own rows.
 *
 * TOLERANT: a failed read yields an empty map, which degrades to "everything looks
 * fresh" (the pre-Cold-Read behaviour), never to a broken page.
 */

/** Recent history is what matters for freshness; cap the scan for big learners. */
const ATTEMPT_SCAN_LIMIT = 6000;
const EXAM_SCAN_LIMIT = 60;

export interface LearnerExposure {
  userId: string | null;
  map: Map<string, ExposureEntry>;
}

export async function loadLearnerExposure(): Promise<LearnerExposure> {
  const user = await getCachedUser();
  if (!user) return { userId: null, map: new Map() };
  const supabase = createClient();
  const sightings: Sighting[] = [];

  try {
    const [attempts, exams] = await Promise.all([
      supabase
        .from('attempts')
        .select('question_id, created_at, is_correct, context')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(ATTEMPT_SCAN_LIMIT),
      supabase
        .from('exam_attempts')
        .select('answers, submitted_at, started_at')
        .eq('user_id', user.id)
        .eq('status', 'submitted')
        .order('submitted_at', { ascending: false })
        .limit(EXAM_SCAN_LIMIT),
    ]);

    for (const row of (attempts.data ?? []) as {
      question_id: string;
      created_at: string;
      is_correct: boolean;
      context: string;
    }[]) {
      sightings.push({
        questionId: row.question_id,
        atMs: Date.parse(row.created_at),
        correct: row.is_correct,
        mock: row.context === 'exam',
      });
    }

    for (const row of (exams.data ?? []) as {
      answers: unknown;
      submitted_at: string | null;
      started_at: string | null;
    }[]) {
      const atMs = Date.parse(row.submitted_at ?? row.started_at ?? '');
      if (!Array.isArray(row.answers) || !Number.isFinite(atMs)) continue;
      for (const a of row.answers as { questionId?: unknown }[]) {
        if (typeof a?.questionId !== 'string') continue;
        sightings.push({ questionId: a.questionId, atMs, correct: null, mock: true });
      }
    }
  } catch {
    return { userId: user.id, map: new Map() };
  }

  return { userId: user.id, map: buildExposureMap(sightings) };
}
