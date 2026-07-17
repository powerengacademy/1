import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ExamSubmission, PASS_MARK } from '@/contracts';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { gradeExam, updateMastery } from '@/modules/practice';
import { persistExamSubmission, intakeReviewCard } from '@/modules/practice/persistence-db';
import { selectRowsStrict, upsertRows } from '@/modules/auth/db';
import { loadSectionExamPool } from '@/modules/learning/data';
import { loadAnyAccess } from '@/modules/payments/access';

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

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const user = await getCachedUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  // Paywall (free = first lesson only): chapter exams require a paid plan.
  if (!(await loadAnyAccess())) {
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
  const pool = await loadSectionExamPool(sectionId);
  if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const submittedIds = new Set(submission.answers.map((a) => a.questionId));
  const examQuestions = pool.questions.filter((q) => submittedIds.has(q.id));
  if (examQuestions.length === 0) return NextResponse.json({ error: 'no_questions' }, { status: 400 });

  const result = gradeExam(examQuestions, submission, { passMark: PASS_MARK });
  const answerKey: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const q of examQuestions) {
    answerKey[q.id] = q.answerIndex;
    explanations[q.id] = q.explanation;
  }

  const supabase = createClient();
  const now = new Date().toISOString();
  const today = todayLocal();
  const masteryByObjective: Record<string, number> = {};

  try {
    await persistExamSubmission(
      supabase,
      user.id,
      {
        examAttemptId: submission.examAttemptId,
        courseId: pool.courseId,
        paperId: null, // null => chapter exam (mocks set paper_id)
        result,
        answers: submission.answers,
        startedAtIso: new Date(Date.now() - result.durationSeconds * 1000).toISOString(),
      },
      now,
      today,
    );

    // Per-objective mastery from the ACTUAL answers, weighted by each question's
    // real difficulty (EMA via updateMastery) — not a synthesized correct/wrong run.
    const selectedByQuestion = new Map(submission.answers.map((a) => [a.questionId, a.selectedIndex]));
    // STRICT read scoped to the touched topics — a failed read aborts the fold
    // (caught below) instead of seeding every objective's score at 0.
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
      const selected = selectedByQuestion.get(q.id);
      const correct = selected !== null && selected !== undefined && selected === q.answerIndex;
      const upd = updateMastery({
        current: cur.score,
        correct,
        difficultyValue: q.difficultyValue,
        attemptsCount: cur.attempts,
      });
      cur.score = upd.score;
      cur.attempts = upd.attemptsCount;
      if (!correct) await intakeReviewCard(supabase, user.id, q.id, today, now);
    }
    const ups = [...working.entries()].map(([topicId, v]) => {
      masteryByObjective[topicId] = v.score;
      return {
        user_id: user.id,
        topic_id: topicId,
        score: v.score,
        attempts_count: v.attempts,
        last_practiced_at: now,
        updated_at: now,
      };
    });
    if (ups.length > 0) await upsertRows(supabase, 'mastery', ups, { onConflict: 'user_id,topic_id' });
  } catch (e) {
    // Never deny the learner their result on a persistence hiccup — but log it.
    reportServerError(e, { boundary: 'api/learning/chapter-exam/grade', stage: 'persist' });
  }

  return NextResponse.json({
    result,
    answerKey,
    explanations,
    chapterPassed: result.passed,
    masteryByObjective,
    note: result.passed
      ? 'Chapter cleared — these objectives count toward your readiness.'
      : 'Below 65% — the chapter is not complete. These objectives go back into your rotation.',
  });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/chapter-exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
