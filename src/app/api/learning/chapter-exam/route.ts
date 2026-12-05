import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PASS_MARK } from '@/contracts';
import { isSupabaseConfigured } from '@/lib/env';
import { getCachedUser } from '@/lib/supabase/server';
import { heldResponse } from '@/lib/security/account-integrity';
import { reportServerError } from '@/lib/monitoring/report';
import { toPublicQuestions } from '@/modules/practice';
import { assembleChapterExam } from '@/modules/learning';
import { loadLearnerExposure } from '@/modules/practice/data/exposure';
import { mockPriority } from '@/modules/practice/exposure';
import { loadSectionExamPool } from '@/modules/learning/data';
import { entitlementsUnavailableResponse, loadAnyAccessGate } from '@/modules/payments/access';

/**
 * Assemble a CHAPTER exam for one section (stays within the section's objectives).
 * Returns only PublicQuestions (no answer leak before submit). Grading + the soft
 * gate happen in ./grade. Content-gated: 409 when the section has no servable
 * questions yet (draft phase / not verified).
 */
const Body = z.object({
  sectionId: z.string().uuid(),
  count: z.number().int().min(3).max(60).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  }
  const user = await getCachedUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const held = await heldResponse(user.id);
  if (held) return held;
  // Paywall (free = first lesson only): chapter exams require a paid plan.
  // 'unknown' = the entitlement read failed — 503 + retry, never a 402 for a
  // possibly-paying learner (audit: entitlement unknown-state).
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

  try {
    const pool = await loadSectionExamPool(parsed.data.sectionId);
    if (!pool) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (pool.questions.length === 0) {
      return NextResponse.json({ error: 'in_preparation' }, { status: 409 });
    }

    const count = Math.min(parsed.data.count ?? 15, pool.questions.length);
    // Cold Read: never-seen questions first, so a re-taken chapter exam isn't a memory test.
    const exposure = await loadLearnerExposure();
    const nowMs = Date.now();
    const selected = assembleChapterExam(pool.questions, count, Math.random, (q) =>
      mockPriority(user.id, q.id, exposure.map, nowMs),
    );
    const examAttemptId = globalThis.crypto.randomUUID();

    return NextResponse.json({
      examAttemptId,
      config: {
        courseId: pool.courseId,
        paperId: null,
        sectionId: parsed.data.sectionId,
        questionCount: selected.length,
        durationSeconds: selected.length * 75,
        passMark: PASS_MARK,
      },
      questions: toPublicQuestions(selected),
    });
  } catch (e) {
    reportServerError(e, { boundary: 'api/learning/chapter-exam' });
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
