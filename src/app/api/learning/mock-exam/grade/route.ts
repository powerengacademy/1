import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ExamSubmission } from '@/contracts';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { gradeExam } from '@/modules/practice';
import { persistExamSubmission } from '@/modules/practice/persistence-db';
import {
  applyExamMasteryFold,
  clampExamDurationSeconds,
  isDuplicateExamAttempt,
  loadStoredExamResult,
} from '@/modules/practice/exam-fold';
import { loadPaperGradingPool } from '@/modules/learning/data';
import { entitlementsUnavailableResponse, loadPaperAccessGate } from '@/modules/payments/access';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { heldResponse } from '@/lib/security/account-integrity';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

/**
 * Grade a MOCK paper. Fetches ONLY the submitted question ids, scoped to this
 * paper's objectives (loadPaperGradingPool) — never the paper's whole bank per
 * submission. Uses the SAME content gate as mock assembly so a draft-mode mock
 * grades against the pool it was built from — never the production-only
 * loadQuestions filter. Records a per-paper attempt (paper_id set) that the
 * readiness model counts as a timed mock, and updates per-objective mastery
 * from the actual answers.
 */
const Body = z.object({
  examAttemptId: z.string().uuid(),
  paperId: z.string().uuid(),
  submission: ExamSubmission,
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const user = await getCachedUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  // Anti-scraping: cap how fast one account can grade (each grade returns an
  // entire paper's answer key + explanations). Same bucket + limits as the
  // practice grader, so rotating graders can't multiply the cap.
  const limited = await enforceRateLimit('exam-grade', user.id, 40, 60);
  if (limited) return limited;

  // Account-integrity: a held account can't pull answer keys via the grader.
  const held = await heldResponse(user.id);
  if (held) return held;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request', issues: parsed.error.flatten() }, { status: 400 });
  }
  const { examAttemptId, paperId, submission } = parsed.data;
  if (examAttemptId !== submission.examAttemptId) {
    return NextResponse.json({ error: 'attempt_id_mismatch' }, { status: 400 });
  }

  try {
  // Only the submitted ids resolve — and only when they belong to this paper's
  // objectives, so the answer-key response can never cross the per-paper
  // entitlement boundary (same set the old whole-bank intersection produced).
  const pool = await loadPaperGradingPool(
    paperId,
    submission.answers.map((a) => a.questionId),
  );
  if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  // 'unknown' = the entitlement read failed — 503 + retry, never a 402 that
  // paywalls a possibly-paying learner mid-exam (audit: entitlement unknown-state).
  const access = await loadPaperAccessGate(pool.courseId, pool.paperId);
  if (access === 'unknown') return entitlementsUnavailableResponse();
  if (!access.hasAccess) {
    return NextResponse.json({ error: 'payment_required' }, { status: 402 });
  }

  const examQuestions = pool.questions;
  if (examQuestions.length === 0) return NextResponse.json({ error: 'no_questions' }, { status: 400 });

  // Client durationSeconds is ADVISORY: clamp to this paper's time limit —
  // ~108 s/question, the same budget the assembly route serves — before it
  // feeds the result, the derived started_at, and study-day minutes.
  const gradedSubmission: ExamSubmission = {
    ...submission,
    durationSeconds: clampExamDurationSeconds(
      submission.durationSeconds,
      examQuestions.length * 108,
    ),
  };

  const result = gradeExam(examQuestions, gradedSubmission, { passMark: pool.passMark });
  const answerKey: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const q of examQuestions) {
    answerKey[q.id] = q.answerIndex;
    explanations[q.id] = q.explanation;
  }

  const supabase = createClient();
  const now = new Date().toISOString();
  // The learner's calendar day (stored timezone; UTC until synced) — feeds the
  // study-day bump and the miss intake's due dates (lib/dates).
  const today = todayInTimeZone(resolveUserTimeZone(await loadUserTimeZone(supabase, user.id)));

  try {
    // IDEMPOTENT on the client-supplied examAttemptId (uuid PK): the insert runs
    // FIRST, so a duplicate submit (the UI's retry / auto-submit loop) never
    // re-folds mastery or re-bumps study-day totals.
    try {
      await persistExamSubmission(
        supabase,
        user.id,
        {
          examAttemptId: gradedSubmission.examAttemptId,
          courseId: pool.courseId,
          paperId: pool.paperId, // set => counts as a mock for readiness
          result,
          answers: gradedSubmission.answers,
          startedAtIso: new Date(Date.now() - result.durationSeconds * 1000).toISOString(),
        },
        now,
        today,
      );
    } catch (e) {
      if (isDuplicateExamAttempt(e)) {
        // Already graded: return the STORED result (never deny the learner
        // their result) without re-running the fold or the study-day bump.
        const stored = await loadStoredExamResult(supabase, user.id, gradedSubmission.examAttemptId);
        return NextResponse.json({ result: stored ?? result, answerKey, explanations });
      }
      throw e;
    }

    // Per-objective mastery + SRS intake from the actual answers — the shared
    // per-topic fold (exam-fold.ts): one strict read, one upsert per topic.
    await applyExamMasteryFold(supabase, user.id, examQuestions, gradedSubmission.answers, now, today);
  } catch (e) {
    // Result still returns even if persistence hiccups — but log it, never silent.
    reportServerError(e, { boundary: 'api/learning/mock-exam/grade', stage: 'persist' });
  }

  // A graded mock moves mastery/readiness — invalidate the router-cached
  // progress surfaces so the next navigation shows it.
  try {
    revalidatePath('/learn', 'layout');
    revalidatePath('/dashboard');
    revalidatePath('/exam');
  } catch {
    /* cache invalidation must never fail grading */
  }

  return NextResponse.json({ result, answerKey, explanations });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/mock-exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
