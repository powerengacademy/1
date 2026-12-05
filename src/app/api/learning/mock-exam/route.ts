import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env';
import { getCachedUser } from '@/lib/supabase/server';
import { heldResponse } from '@/lib/security/account-integrity';
import { reportServerError } from '@/lib/monitoring/report';
import { toPublicQuestions } from '@/modules/practice';
import { assembleMockExam } from '@/modules/learning';
import { loadMockPaperPools } from '@/modules/learning/data';
import { loadLearnerExposure } from '@/modules/practice/data/exposure';
import { mockPriority } from '@/modules/practice/exposure';
import { entitlementsUnavailableResponse, loadPaperAccessGate } from '@/modules/payments/access';

/**
 * Assemble a full MOCK paper, sampled in proportion to the authentic per-section
 * exam weightings (the readiness instrument). Returns only PublicQuestions.
 * Grading reuses POST /api/practice/exam/grade, which records a per-paper
 * exam_attempt (paper_id set) that the readiness model counts as a mock.
 */
const Body = z.object({
  paperId: z.string().uuid(),
  count: z.number().int().min(10).max(200).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const user = await getCachedUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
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

  try {
    const pool = await loadMockPaperPools(parsed.data.paperId);
    if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    // 'unknown' = the entitlement read failed — 503 + retry, never a 402 for a
    // possibly-paying learner (audit: entitlement unknown-state).
    const access = await loadPaperAccessGate(pool.courseId, pool.paperId);
    if (access === 'unknown') return entitlementsUnavailableResponse();
    if (!access.hasAccess) {
      return NextResponse.json({ error: 'payment_required' }, { status: 402 });
    }

    const available = pool.pools.reduce((s, p) => s + p.questions.length, 0);
    if (available === 0) return NextResponse.json({ error: 'in_preparation' }, { status: 409 });

    const total = Math.min(parsed.data.count ?? 100, available);
    // Cold Read: each section takes questions this learner has never seen first,
    // starting with their private mock reserve (never served in practice), then
    // ones never used in an earlier mock. A mock that predicts the exam has to be
    // made of questions they haven't memorized.
    const exposure = await loadLearnerExposure();
    const nowMs = Date.now();
    const assembly = assembleMockExam(pool.pools, total, Math.random, (q) =>
      mockPriority(user.id, q.id, exposure.map, nowMs),
    );
    if (assembly.assembled === 0) return NextResponse.json({ error: 'in_preparation' }, { status: 409 });

    const examAttemptId = globalThis.crypto.randomUUID();
    return NextResponse.json({
      examAttemptId,
      config: {
        courseId: pool.courseId,
        paperId: pool.paperId,
        questionCount: assembly.assembled,
        // ~108s/question on a real 100-question, 3-hour paper.
        durationSeconds: assembly.assembled * 108,
        passMark: pool.passMark,
      },
      allocation: assembly.allocation,
      questions: toPublicQuestions(assembly.questions),
    });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/mock-exam' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
