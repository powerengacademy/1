import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ExamSubmission, PASS_MARK, type Question } from '@/contracts';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/monitoring/report';
import { gradeExam, updateMastery } from '@/modules/practice';
import { persistExamSubmission, intakeReviewCard } from '@/modules/practice/persistence-db';
import { selectRowsStrict, upsertRows } from '@/modules/auth/db';
import { loadMockPaperPools } from '@/modules/learning/data';
import { loadAccessForPaper } from '@/modules/payments/access';

/**
 * Grade a MOCK paper. Uses the SAME content gate as mock assembly
 * (loadMockPaperPools) so a draft-mode mock grades against the pool it was built
 * from — never the production-only loadQuestions filter. Records a per-paper
 * attempt (paper_id set) that the readiness model counts as a timed mock, and
 * updates per-objective mastery from the actual answers.
 */
const Body = z.object({
  examAttemptId: z.string().uuid(),
  paperId: z.string().uuid(),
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
  const pool = await loadMockPaperPools(paperId);
  if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!(await loadAccessForPaper(pool.courseId, pool.paperId)).hasAccess) {
    return NextResponse.json({ error: 'payment_required' }, { status: 402 });
  }

  const all: Question[] = pool.pools.flatMap((p) => p.questions);
  const submittedIds = new Set(submission.answers.map((a) => a.questionId));
  const examQuestions = all.filter((q) => submittedIds.has(q.id));
  if (examQuestions.length === 0) return NextResponse.json({ error: 'no_questions' }, { status: 400 });

  const result = gradeExam(examQuestions, submission, { passMark: pool.passMark });
  const answerKey: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const q of examQuestions) {
    answerKey[q.id] = q.answerIndex;
    explanations[q.id] = q.explanation;
  }

  const supabase = createClient();
  const now = new Date().toISOString();
  const today = todayLocal();

  try {
    await persistExamSubmission(
      supabase,
      user.id,
      {
        examAttemptId: submission.examAttemptId,
        courseId: pool.courseId,
        paperId: pool.paperId, // set => counts as a mock for readiness
        result,
        answers: submission.answers,
        startedAtIso: new Date(Date.now() - result.durationSeconds * 1000).toISOString(),
      },
      now,
      today,
    );

    const selectedByQuestion = new Map(submission.answers.map((a) => [a.questionId, a.selectedIndex]));
    // STRICT read scoped to the touched topics — a failed read aborts the fold
    // (caught below) instead of seeding every topic's score at 0.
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
      const upd = updateMastery({ current: cur.score, correct, difficultyValue: q.difficultyValue, attemptsCount: cur.attempts });
      cur.score = upd.score;
      cur.attempts = upd.attemptsCount;
      if (!correct) await intakeReviewCard(supabase, user.id, q.id, today, now);
    }
    const ups = [...working.entries()].map(([topicId, v]) => ({
      user_id: user.id,
      topic_id: topicId,
      score: v.score,
      attempts_count: v.attempts,
      last_practiced_at: now,
      updated_at: now,
    }));
    if (ups.length > 0) await upsertRows(supabase, 'mastery', ups, { onConflict: 'user_id,topic_id' });
  } catch (e) {
    // Result still returns even if persistence hiccups — but log it, never silent.
    reportServerError(e, { boundary: 'api/learning/mock-exam/grade', stage: 'persist' });
  }

  return NextResponse.json({ result, answerKey, explanations });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/mock-exam/grade' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
