import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ExamSubmission, PASS_MARK } from '@/contracts';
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
import { selectRows } from '@/modules/auth/db';
import { loadSectionGradingPool } from '@/modules/learning/data';
import { entitlementsUnavailableResponse, loadAnyAccessGate } from '@/modules/payments/access';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { heldResponse } from '@/lib/security/account-integrity';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

/**
 * Grade a CHAPTER exam (server-side; the client never holds the key before this).
 * Updates per-objective mastery from the ACTUAL graded answers (real difficulty),
 * records the attempt, and applies the SOFT GATE: a score < 0.65 does NOT
 * complete the chapter — the result lowers those objectives' mastery so they drop
 * back into the path/coach rotation.
 */
const Body = z.object({
  examAttemptId: z.string().uuid(),
  sectionId: z.string().uuid(),
  submission: ExamSubmission,
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  }
  const user = await getCachedUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  // Anti-scraping: cap how fast one account can grade (each grade returns the
  // chapter's answer key + explanations). Same bucket + limits as the practice
  // grader, so rotating graders can't multiply the cap.
  const limited = await enforceRateLimit('exam-grade', user.id, 40, 60);
  if (limited) return limited;

  // Account-integrity: a held account can't pull answer keys via the grader.
  const held = await heldResponse(user.id);
  if (held) return held;

  // Paywall (free = first lesson only): chapter exams require a paid plan.
  // 'unknown' = the entitlement read failed — 503 + retry, never a 402 that
  // paywalls a possibly-paying learner mid-exam (audit: entitlement unknown-state).
  const access = await loadAnyAccessGate();
  if (access === 'unknown') return entitlementsUnavailableResponse();
  if (!access) {
    return NextResponse.json({ error: 'payment_required' }, { status: 402 });
  }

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
  const { examAttemptId, sectionId, submission } = parsed.data;
  // The persisted attempt id must equal the graded result id (one source of truth).
  if (examAttemptId !== submission.examAttemptId) {
    return NextResponse.json({ error: 'attempt_id_mismatch' }, { status: 400 });
  }

  try {
  // Only the submitted ids resolve — scoped to this section's objectives, never
  // the section's whole pool re-fetched per submission (same set the old
  // pool-intersection produced, without the wholesale transfer).
  const pool = await loadSectionGradingPool(
    sectionId,
    submission.answers.map((a) => a.questionId),
  );
  if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const examQuestions = pool.questions;
  if (examQuestions.length === 0) return NextResponse.json({ error: 'no_questions' }, { status: 400 });

  // Client durationSeconds is ADVISORY: clamp to this chapter's time limit —
  // ~75 s/question, the same budget the assembly route serves — before it
  // feeds the result, the derived started_at, and study-day minutes.
  const gradedSubmission: ExamSubmission = {
    ...submission,
    durationSeconds: clampExamDurationSeconds(
      submission.durationSeconds,
      examQuestions.length * 75,
    ),
  };

  const result = gradeExam(examQuestions, gradedSubmission, { passMark: PASS_MARK });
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
  let finalResult = result;
  let masteryByObjective: Record<string, number> = {};

  try {
    // IDEMPOTENT on the client-supplied examAttemptId (uuid PK): the insert runs
    // FIRST, so a duplicate submit (the UI's retry / auto-submit loop) never
    // re-folds mastery or re-bumps study-day totals.
    let duplicate = false;
    try {
      await persistExamSubmission(
        supabase,
        user.id,
        {
          examAttemptId: gradedSubmission.examAttemptId,
          courseId: pool.courseId,
          paperId: null, // null => chapter exam (mocks set paper_id)
          result,
          answers: gradedSubmission.answers,
          startedAtIso: new Date(Date.now() - result.durationSeconds * 1000).toISOString(),
        },
        now,
        today,
      );
    } catch (e) {
      if (!isDuplicateExamAttempt(e)) throw e;
      // Already graded: respond with the STORED result (never deny the learner
      // their result) without re-running the fold or the study-day bump.
      duplicate = true;
      const stored = await loadStoredExamResult(supabase, user.id, gradedSubmission.examAttemptId);
      if (stored) finalResult = stored;
      // Display-only: the objectives' CURRENT scores (the fold already ran on
      // the first submit), read tolerantly — an empty map degrades gracefully.
      const rows = await selectRows(supabase, 'mastery', {
        eq: { column: 'user_id', value: user.id },
        in: { column: 'topic_id', values: [...new Set(examQuestions.map((q) => q.topicId))] },
      });
      for (const r of rows) masteryByObjective[r.topic_id] = r.score;
    }
    if (!duplicate) {
      // Per-objective mastery from the ACTUAL answers, weighted by each question's
      // real difficulty (EMA via updateMastery) — the shared per-topic fold
      // (exam-fold.ts): one strict read, one upsert per topic.
      masteryByObjective = await applyExamMasteryFold(
        supabase,
        user.id,
        examQuestions,
        gradedSubmission.answers,
        now,
        today,
      );
    }
  } catch (e) {
    // Never deny the learner their result on a persistence hiccup — but log it.
    reportServerError(e, { boundary: 'api/learning/chapter-exam/grade', stage: 'persist' });
  }

  // A graded chapter exam moves mastery/readiness — invalidate the
  // router-cached progress surfaces so the next navigation shows it.
  try {
    revalidatePath('/learn', 'layout');
    revalidatePath('/dashboard');
    revalidatePath('/exam');
  } catch {
    /* cache invalidation must never fail grading */
  }

  return NextResponse.json({
    result: finalResult,
    answerKey,
    explanations,
    chapterPassed: finalResult.passed,
    masteryByObjective,
    note: finalResult.passed
      ? 'Chapter cleared — these objectives count toward your readiness.'
      : 'Below 65% — the chapter is not complete. These objectives go back into your rotation.',
  });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/chapter-exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
