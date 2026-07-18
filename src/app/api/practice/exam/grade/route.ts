import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ExamConfig, ExamSubmission, PASS_MARK } from '@/contracts';
import { gradeExam } from '@/modules/practice';
import { loadQuestionsForGrading } from '@/modules/practice/data/questions';
import {
  applyExamMasteryFold,
  clampExamDurationSeconds,
  isDuplicateExamAttempt,
  loadStoredExamResult,
} from '@/modules/practice/exam-fold';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { persistExamSubmission } from '@/modules/practice/persistence-db';
import { entitlementsUnavailableResponse, loadAnyAccessGate } from '@/modules/payments/access';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass, listTopicsForCourse } from '@/modules/catalog';
import { enforceRateLimit, clientIp } from '@/lib/security/rate-limit';
import { heldResponse } from '@/lib/security/account-integrity';
import { resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

/**
 * Server-side exam grading (CLAUDE.md §5.5, ARCHITECTURE.md §6).
 *
 * Grading runs ON THE SERVER so the answer key is never exposed to the client
 * before submit — the client only ever holds PublicQuestion. The route reloads
 * the trusted full questions, grades the submission against them, and returns the
 * ExamResult plus the answer key + explanations for the post-submit review only.
 */

const GradeRequest = z.object({
  config: ExamConfig,
  submission: ExamSubmission,
  isSample: z.boolean().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = GradeRequest.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { config, submission } = parsed.data;

  // Anti-scraping: cap how fast one account can grade (each grade returns answer
  // keys). Per user when known, else per IP. Fail-open.
  const grader = await getCachedUser();
  const limited = await enforceRateLimit(
    'exam-grade',
    grader?.id ?? clientIp(request.headers),
    40,
    60,
  );
  if (limited) return limited;

  // Account-integrity: a held account can't pull answer keys via the grader.
  if (grader) {
    const held = await heldResponse(grader.id);
    if (held) return held;
  }

  try {
  if (isSupabaseConfigured) {
    // 'unknown' = the entitlement read failed — 503 + retry, never a 402 that
    // paywalls a possibly-paying learner mid-exam (audit: entitlement unknown-state).
    const access = await loadAnyAccessGate();
    if (access === 'unknown') return entitlementsUnavailableResponse();
    if (!access) {
      return NextResponse.json({ error: 'payment_required' }, { status: 402 });
    }
  }

  // SERVER-DERIVE the scope — never trust the client's config.courseId/paperId for the
  // bank OR the readiness attribution (a client could claim a paper they do not own to
  // inflate readiness). The generic simulator is always the learner's own class + paper.
  const profile = grader ? await getProfile() : null;
  const serverCourse = profile?.targetClass
    ? await getPublishedCourseByClass(profile.targetClass)
    : null;
  const courseId = serverCourse?.id ?? config.courseId;

  // Reload the trusted rows server-side for EXACTLY the submitted ids
  // (verified+published; demo fallback only when unconfigured) — never the whole
  // course bank per submission. The by-id read is course-agnostic, so it also
  // covers the learner who changed target class mid-exam (the old whole-bank
  // path needed a second full-bank fallback fetch for that); a retired/draft id
  // simply doesn't resolve, exactly as it dropped out of the old bank filter.
  const submittedIds = Array.from(new Set(submission.answers.map((a) => a.questionId)));
  const { questions: examQuestions, topicTitles } = await loadQuestionsForGrading(submittedIds);
  if (examQuestions.length === 0) {
    return Response.json(
      { error: 'We could not grade this exam — no matching questions were found. Please retry.' },
      { status: 400 },
    );
  }

  // ONE exam room (founder: sim vs mock was redundant): a per-paper sitting IS
  // the qualifying mock. Derive the paper from the SERVER's syllabus mapping
  // over the actually-submitted questions — never the client's config. Exactly
  // one known paper covering every submitted question → record it (counts
  // toward the exam-ready gate); any mix or unknown topic → null (the
  // class-wide dress rehearsal, which never mis-credits the gate).
  let paperId: string | null = null;
  if (serverCourse) {
    try {
      const topics = await listTopicsForCourse(serverCourse.id);
      const sectionPaper = new Map(
        topics.filter((t) => t.parentTopicId === null).map((t) => [t.id, t.paperId]),
      );
      const topicPaper = new Map(
        topics
          .filter((t) => t.parentTopicId !== null)
          .map((t) => [t.id, sectionPaper.get(t.parentTopicId as string) ?? null]),
      );
      const papersCovered = new Set(examQuestions.map((q) => topicPaper.get(q.topicId) ?? null));
      if (papersCovered.size === 1) {
        paperId = [...papersCovered][0] ?? null;
      }
    } catch {
      // stay null — a dress rehearsal, never a mis-credited mock
    }
  }

  // Client durationSeconds is ADVISORY (part of the client-forgeable-exam
  // finding): clamp to the sim's configured limit + the generous global cap
  // before it feeds the result, the derived started_at, and study-day minutes.
  const gradedSubmission: ExamSubmission = {
    ...submission,
    durationSeconds: clampExamDurationSeconds(submission.durationSeconds, config.durationSeconds),
  };

  const result = gradeExam(examQuestions, gradedSubmission, {
    // SERVER-AUTHORITATIVE pass mark — never trust the client config (a client could POST
    // passMark:0 to force a "Pass" that persists). 65% SOPEEC is the only valid value here.
    passMark: PASS_MARK,
    topicTitles,
  });

  const answerKey: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const q of examQuestions) {
    answerKey[q.id] = q.answerIndex;
    explanations[q.id] = q.explanation;
  }

  // Persist the submitted attempt + feed per-objective mastery (spec Part 5.5:
  // "recommend the sim does feed mastery so the report's Fix it reflects in the map").
  // Never block grading on a persistence failure.
  if (!parsed.data.isSample && isSupabaseConfigured) {
    try {
      const user = await getCachedUser();
      if (user) {
        const supabase = createClient();
        const now = new Date();
        const nowIso = now.toISOString();
        // The learner's calendar day (stored timezone; UTC until synced) — the
        // profile was already loaded above for the server-derived scope.
        const today = todayInTimeZone(resolveUserTimeZone(profile?.timezone), now);

        // IDEMPOTENT on the client-supplied examAttemptId (uuid PK): insert the
        // attempt row FIRST. The UI's own retry + the auto-submit loop can
        // re-POST the same attempt; a duplicate must not re-fold mastery or
        // re-bump study-day totals.
        try {
          await persistExamSubmission(
            supabase,
            user.id,
            {
              examAttemptId: gradedSubmission.examAttemptId,
              courseId,
              paperId,
              result,
              answers: gradedSubmission.answers,
              startedAtIso: new Date(now.getTime() - result.durationSeconds * 1000).toISOString(),
            },
            nowIso,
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

        // Feed mastery AND schedule missed questions for spaced review (parity
        // with practice + mock exams) — the shared per-topic fold (exam-fold.ts):
        // one strict read, EMA accumulated per topic, one upsert per topic.
        await applyExamMasteryFold(
          supabase,
          user.id,
          examQuestions,
          gradedSubmission.answers,
          nowIso,
          today,
        );
      }
    } catch (e) {
      // The learner still gets their result (deliberate: grading never blocks on
      // persistence) — but a lost write/aborted fold is logged, never silent.
      reportServerError(e, { boundary: 'api/practice/exam/grade', stage: 'persist' });
    }
    // A graded sitting moves mastery, readiness, and the attempt ledger —
    // invalidate the router-cached progress surfaces so the next navigation
    // shows it (mutations without revalidation left the old map on screen).
    try {
      revalidatePath('/learn', 'layout');
      revalidatePath('/dashboard');
      revalidatePath('/exam');
    } catch {
      /* cache invalidation must never fail grading */
    }
  }

  return NextResponse.json({ result, answerKey, explanations });
  } catch (e) {
    reportServerError(e, { boundary: 'api/practice/exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
