import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ExamConfig, ExamSubmission, PASS_MARK } from '@/contracts';
import { gradeExam, updateMastery } from '@/modules/practice';
import { loadQuestions } from '@/modules/practice/data/questions';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { selectRowsStrict, upsertRows } from '@/modules/auth/db';
import { persistExamSubmission, intakeReviewCard } from '@/modules/practice/persistence-db';
import { loadAnyAccess } from '@/modules/payments/access';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass, listTopicsForCourse } from '@/modules/catalog';
import { enforceRateLimit, clientIp } from '@/lib/security/rate-limit';
import { heldResponse } from '@/lib/security/account-integrity';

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
  if (isSupabaseConfigured && !(await loadAnyAccess())) {
    return NextResponse.json({ error: 'payment_required' }, { status: 402 });
  }

  // SERVER-DERIVE the scope — never trust the client's config.courseId/paperId for the
  // bank OR the readiness attribution (a client could claim a paper they do not own to
  // inflate readiness). The generic simulator is always the learner's own class + paper.
  const profile = grader ? await getProfile() : null;
  const serverCourse = profile?.targetClass
    ? await getPublishedCourseByClass(profile.targetClass)
    : null;
  const courseId = serverCourse?.id ?? config.courseId;

  // Reload the trusted bank server-side (verified+published, or demo fallback).
  const submittedIds = new Set(submission.answers.map((a) => a.questionId));
  let { questions, topicTitles } = await loadQuestions(courseId);
  // Only grade questions that were actually part of this submission, preserving
  // the served order/denominator.
  let examQuestions = questions.filter((q) => submittedIds.has(q.id));
  // If the server-derived course has no overlap with the submitted questions — e.g. the
  // learner changed their target class mid-exam — grade against the bank the submission
  // actually came from rather than silently scoring 0% on an empty intersection.
  if (examQuestions.length === 0 && config.courseId && config.courseId !== courseId) {
    const fallback = await loadQuestions(config.courseId);
    questions = fallback.questions;
    topicTitles = fallback.topicTitles;
    examQuestions = questions.filter((q) => submittedIds.has(q.id));
  }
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

  const result = gradeExam(examQuestions, submission, {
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
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        // Build a questionId → correct map from the graded result.
        const answerMap = new Map(
          submission.answers.map((a) => [a.questionId, a.selectedIndex]),
        );

        // Feed mastery AND schedule missed questions for spaced review (parity with
        // practice + mock exams). Fold per TOPIC in one read-modify-write — a 100-question
        // paper has many questions per topic, so firing applyMasteryDelta per question in
        // parallel lost-updates all but the last (under-crediting mastery). Mirror the
        // mock/chapter routes: read mastery once, accumulate per topic, upsert once.
        // STRICT read scoped to the touched topics: a failed read must abort the
        // fold (throw into the catch below), not seed every topic's score at 0.
        const masteryRows = await selectRowsStrict(supabase, 'mastery', {
          eq: { column: 'user_id', value: user.id },
          in: { column: 'topic_id', values: [...new Set(examQuestions.map((q) => q.topicId))] },
        });
        const working = new Map<string, { score: number; attempts: number }>();
        for (const q of examQuestions) {
          if (!working.has(q.topicId)) {
            const ex = masteryRows.find((r) => r.topic_id === q.topicId);
            working.set(q.topicId, { score: ex?.score ?? 0, attempts: ex?.attempts_count ?? 0 });
          }
          const cur = working.get(q.topicId)!;
          const correct = answerMap.get(q.id) === q.answerIndex;
          const upd = updateMastery({
            current: cur.score,
            correct,
            difficultyValue: q.difficultyValue ?? 0.5,
            attemptsCount: cur.attempts,
          });
          cur.score = upd.score;
          cur.attempts = upd.attemptsCount;
          if (!correct) await intakeReviewCard(supabase, user.id, q.id, today, nowIso);
        }
        const masteryUpserts = [...working.entries()].map(([topicId, v]) => ({
          user_id: user.id,
          topic_id: topicId,
          score: v.score,
          attempts_count: v.attempts,
          last_practiced_at: nowIso,
          updated_at: nowIso,
        }));
        if (masteryUpserts.length > 0) {
          await upsertRows(supabase, 'mastery', masteryUpserts, { onConflict: 'user_id,topic_id' });
        }

        await persistExamSubmission(
          supabase,
          user.id,
          {
            examAttemptId: submission.examAttemptId,
            courseId,
            paperId,
            result,
            answers: submission.answers,
            startedAtIso: new Date(now.getTime() - result.durationSeconds * 1000).toISOString(),
          },
          nowIso,
          today,
        );
      }
    } catch (e) {
      // The learner still gets their result (deliberate: grading never blocks on
      // persistence) — but a lost write/aborted fold is logged, never silent.
      reportServerError(e, { boundary: 'api/practice/exam/grade', stage: 'persist' });
    }
  }

  return NextResponse.json({ result, answerKey, explanations });
  } catch (e) {
    reportServerError(e, { boundary: 'api/practice/exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
