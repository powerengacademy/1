import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCachedUser } from '@/lib/supabase/server';
import { captureServerEvent } from '@/lib/analytics/capture';
import { isAnalyticsEvent, isServerAuthoritativeEvent } from '@/lib/analytics/events';
import { checkRateLimit, clientIp } from '@/lib/security/rate-limit';

/**
 * POST /api/analytics — the client → owned-data bridge for analytics events.
 * Validates the event against the taxonomy (rogue names rejected), attributes to
 * the signed-in user when there is one (else the client's anon id), and writes
 * server-side. Best-effort: always returns 204 so the client tracker is fire-and-
 * forget and a tracking failure never surfaces to the learner.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIMITIVE = z.union([z.string().max(500), z.number(), z.boolean(), z.null()]);

const bodySchema = z.object({
  event: z.string().max(64),
  anonId: z.string().max(64).optional(),
  path: z.string().max(512).optional(),
  // Primitive props only; cap the count so this can't be used to write blobs.
  props: z.record(PRIMITIVE).optional(),
});

export async function POST(req: NextRequest): Promise<Response> {
  // Throttle per IP so the open endpoint can't be flooded with event spam. Over
  // the limit we drop silently (204) — analytics is fire-and-forget by design.
  const limited = await checkRateLimit(`analytics:${clientIp(req.headers)}`, 240, 60);
  if (!limited.allowed) return new NextResponse(null, { status: 204 });

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  // Reject unknown event names so the dashboard's vocabulary stays clean.
  if (!isAnalyticsEvent(parsed.event)) {
    return new NextResponse(null, { status: 204 });
  }

  // Reject SERVER-AUTHORITATIVE events from this public bridge (audit P1 + the
  // engagement-forgery follow-up): a caller must not be able to POST
  // checkout_succeeded / signup_completed / tutor_message_sent / pass_reported —
  // nor script lesson_completed / mastery_passed / exam_submitted /
  // practice_answered — and forge the founder's revenue, activation, or
  // retention telemetry. Those are emitted only by trusted server code (webhook,
  // checkout/auth/growth/tutor, the practice persistence actions, and
  // persistExamSubmission) via captureServerEvent directly.
  if (isServerAuthoritativeEvent(parsed.event)) {
    return new NextResponse(null, { status: 204 });
  }

  const props = parsed.props ? Object.fromEntries(Object.entries(parsed.props).slice(0, 25)) : {};

  let userId: string | null = null;
  try {
    userId = (await getCachedUser())?.id ?? null;
  } catch {
    // anonymous — fall back to the client's anon id
  }

  await captureServerEvent({
    event: parsed.event,
    userId,
    // A signed-in event is attributed by user_id ONLY: the anon id is a
    // client-supplied string, so accepting it alongside a real user would let a
    // caller stitch their session onto an arbitrary anon funnel id (audit).
    anonId: userId ? null : (parsed.anonId ?? null),
    props,
    path: parsed.path ?? null,
  });

  return new NextResponse(null, { status: 204 });
}
