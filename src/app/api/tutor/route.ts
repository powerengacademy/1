import { NextRequest } from 'next/server';
import { TutorRequest, Uuid, type TutorStreamEvent, TUTOR_FAIR_USE } from '@/contracts';
import { streamTutorTurn, streamTutorTurnWithPersistence, isLiveTutorAvailable } from '@/modules/tutor';
import { enforceTutorDailyCap, type TutorTier } from '@/modules/tutor/cap';
import type { TutorTurnContext } from '@/modules/tutor/service';
import { TutorContext } from '@/modules/tutor/context';
import {
  loadActiveSession,
  persistTutorExchange,
  resolveSessionForTurn,
  type ResolvedTutorSession,
} from '@/modules/tutor/session-store';
import { loadObjectiveLesson } from '@/modules/learning/data';
import {
  entitlementsUnavailableResponse,
  loadAnyAccess,
  loadLessonAccessGate,
} from '@/modules/payments/access';
import { getProfile } from '@/modules/auth';
import { getPublishedCourseByClass } from '@/modules/catalog';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { serverEnv } from '@/lib/env.server';
import { isSupabaseConfigured } from '@/lib/env';
import { reportServerError } from '@/lib/monitoring/report';
import { enforceRateLimit, checkRateLimit, clientIp } from '@/lib/security/rate-limit';
import { heldResponse } from '@/lib/security/account-integrity';
import { captureServerEvent } from '@/lib/analytics/capture';

/**
 * SSE streaming tutor route (CLAUDE.md §4.3). Validates the TutorRequest with
 * Zod, then streams TutorStreamEvent frames as Server-Sent Events. Keys stay
 * server-only — the client never sees the Anthropic key; when it is absent the
 * service streams the deterministic offline coach instead.
 *
 * Each SSE frame is `data: <json TutorStreamEvent>\n\n`.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function sseFrame(event: TutorStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * The POST body: the shared TutorRequest contract + the OPTIONAL lesson carry-in
 * (a missed question OR a confused beat — the discriminated TutorContext union).
 * The context is Zod-validated and size-capped here — client-supplied text never
 * enters the system prompt unvalidated — and an absent/null context changes
 * nothing.
 */
const TutorTurnBody = TutorRequest.extend({
  context: TutorContext.nullish(),
});

export async function POST(req: NextRequest): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = TutorTurnBody.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Invalid tutor request.', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Burst limit (on top of the daily message cap below) so the AI endpoint can't
  // be hammered. Keyed per user when known, else per IP.
  const burstUser = await getCachedUser();
  const burst = await enforceRateLimit('tutor', burstUser?.id ?? clientIp(req.headers), 15, 60);
  if (burst) return burst;

  // The tutor requires an account: an unauthenticated caller would otherwise skip BOTH the
  // lesson-access gate and the daily cap below and stream an uncapped (cost-bearing) turn.
  if (!burstUser) {
    return Response.json({ error: 'Please sign in to use the tutor.' }, { status: 401 });
  }

  // Account-integrity: a held account can't burn the AI tutor (cost abuse).
  if (burstUser) {
    const held = await heldResponse(burstUser.id);
    if (held) return held;

    // The tutor is a paid GUIDED-LEARNING surface (free = first lesson only; practice =
    // bank only). Gate on LESSON access — which excludes both free AND practice — before
    // the cap, mirroring the tutor page gate. Closes the direct-API leak (a free account
    // could otherwise spend the free tutor cap by calling this route directly).
    const profile = await getProfile();
    const course = profile?.targetClass
      ? await getPublishedCourseByClass(profile.targetClass)
      : null;
    // 'unknown' = the entitlement read failed — 503 + retry, never a 402 for a
    // possibly-paying learner (audit: entitlement unknown-state).
    const lessonAccess = course ? await loadLessonAccessGate(course.id) : null;
    if (lessonAccess === 'unknown') return entitlementsUnavailableResponse();
    if (!course || !lessonAccess?.hasAccess) {
      return Response.json(
        {
          error:
            'The instructor is part of a guided-learning plan (Paper Pass, Class Pass, or All-Access).',
        },
        { status: 402 },
      );
    }
  }

  // ---- Per-tier daily message cap enforcement (§4.3, §13) ----
  // This is the one paid-cost gate in the product, so it FAILS CLOSED: if we
  // cannot verify the learner's tier, read today's usage, or record this turn,
  // we return 503 rather than granting an uncapped — or unauthorized (Practice
  // tier) — turn. A *missing* subscription row is not an error (free learner
  // proceeds). Logic + the fail-closed contract live in modules/tutor/cap.ts.
  let messagesUsedToday = 0;
  let dailyCap: number = TUTOR_FAIR_USE.free.dailyMessages;
  // The ai_usage row recorded for this turn; updated with real token usage once
  // the stream completes. Null when metering is unconfigured (keyless dev).
  let usageRowId: string | null = null;

  const capUser = await getCachedUser();
  if (capUser) {
    const supabase = createClient();
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const outcome = await enforceTutorDailyCap({
      readTier: async () => {
        const { data, error } = await supabase
          .from('subscriptions')
          .select('tier')
          .eq('user_id', capUser.id)
          .in('status', ['active', 'trialing', 'past_due'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        const subTier = (data?.tier ?? 'free') as TutorTier;
        // Any ACTIVE subscription tier is authoritative — including 'practice', which
        // EXCLUDES the tutor (cap 0). Returning here fixes the fail-open where a practice
        // subscriber was upgraded to the level_pass cap via loadAnyAccess (the Practice
        // plan grants the bank + sim, so loadAnyAccess() returns true for it).
        if (subTier !== 'free') return subTier;
        // Only a FREE-tier user might still hold a one-time Paper/Class Pass ENROLLMENT
        // (no subscription row → tier reads 'free') that grants the tutor at the level_pass
        // cap the pricing page sells. loadAnyAccess handles grace/expiry.
        if (await loadAnyAccess()) return 'level_pass' as TutorTier;
        return subTier;
      },
      // ai_usage RLS allows the owner to SELECT their own rows, so the count uses
      // the request-bound client.
      countUsedToday: async () => {
        const { count, error } = await supabase
          .from('ai_usage')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', capUser.id)
          .gte('created_at', todayStart.toISOString());
        if (error) throw error;
        return count ?? 0;
      },
      // ai_usage is service-role-WRITE only (RLS: select-own, no insert policy).
      // In keyless dev there is no service role and no real cost, so skip metering
      // rather than break the tutor; in prod we insert via the admin client and
      // fail closed on a real error (an uncounted turn would be an uncapped turn).
      recordTurn: async () => {
        if (!isAdminConfigured()) return null;
        const { data, error } = await createAdminClient()
          .from('ai_usage')
          .insert({ user_id: capUser.id, input_tokens: 0, output_tokens: 0 })
          .select('id')
          .single();
        if (error) throw error;
        return data?.id ?? null;
      },
    });

    if (!outcome.allow) {
      if (outcome.reason === 'practice_excluded') {
        // The Practice Exam Subscription does not include the tutor (cap 0): tell
        // them plainly and point at the upgrade, rather than a confusing "0 left".
        return Response.json(
          {
            error:
              'The tutor is part of the full platform, not the Practice subscription. Get a Paper Pass to study with the tutor.',
            limitReached: true,
            upgrade: true,
          },
          { status: 403 },
        );
      }
      if (outcome.reason === 'limit_reached') {
        return Response.json(
          {
            error: `You have used all ${outcome.cap} messages for today. Your limit resets daily.`,
            limitReached: true,
          },
          { status: 429 },
        );
      }
      // 'unverifiable' — fail CLOSED on an infra/DB error.
      return Response.json(
        { error: 'The tutor is briefly unavailable. Please try again in a moment.', retryable: true },
        { status: 503 },
      );
    }

    messagesUsedToday = outcome.used;
    dailyCap = outcome.cap;
    usageRowId = outcome.usageRowId;

    // Atomic daily backstop (audit P1 TOCTOU): enforceTutorDailyCap's
    // count-then-record is non-atomic, so a concurrent burst at the daily
    // boundary could each read used<cap and all proceed (bounded by the 15/60s
    // burst limit above, but still an overage). increment_rate_limit is atomic
    // (INSERT ... ON CONFLICT DO UPDATE ... RETURNING) and a 24h window aligns to
    // 00:00 UTC — matching the daily reset — so this hard-caps the true per-day
    // count even under concurrency. Fails CLOSED when configured. Only reached by
    // paying tiers (free/practice are turned away by the access gate above).
    const dailyGate = await checkRateLimit(`tutor-daily:${capUser.id}`, dailyCap, 86_400);
    if (!dailyGate.allowed) {
      return Response.json(
        {
          error: `You have used all ${dailyCap} messages for today. Your limit resets daily.`,
          limitReached: true,
        },
        { status: 429 },
      );
    }

    // Log the granted tutor turn to the activity stream (admin per-user log + metrics).
    await captureServerEvent({
      event: 'tutor_message_sent',
      userId: capUser.id,
      props: { topicId: parsed.data.topicId ?? null, used: outcome.used, cap: outcome.cap },
    });
  }

  try {
    // Ground the tutor in the lesson the learner is on (+ their mastery) when a
    // topic is supplied, so live coaching teaches from verified source + adapts.
    const context: TutorTurnContext = {};
    if (parsed.data.topicId) {
      try {
        const view = await loadObjectiveLesson(parsed.data.topicId);
        if (view) {
          let masteryScore: number | null = null;
          const user = await getCachedUser();
          if (user) {
            const supabase = createClient();
            const { data: m } = await supabase
              .from('mastery')
              .select('score')
              .eq('user_id', user.id)
              .eq('topic_id', parsed.data.topicId)
              .maybeSingle();
            masteryScore = (m as { score: number } | null)?.score ?? null;
          }
          context.lessonContext = {
            title: view.objective.title,
            sectionTitle: view.objective.sectionTitle,
            body: view.lesson?.body ?? '',
            masteryScore,
          };
        }
      } catch (e) {
        // Grounding is best-effort; never block the turn.
        reportServerError(e, { boundary: 'api/tutor', stage: 'grounding' });
      }
    }

    // SPACING CUES — the learner's weakest attempted objectives, SERVER-derived
    // from their own mastery rows (never client-supplied: this text enters the
    // system prompt). Best-effort; never blocks the turn.
    try {
      const user = await getCachedUser();
      if (user) {
        const supabase = createClient();
        const { data: weakRows } = await supabase
          .from('mastery')
          .select('score, topics(title)')
          .eq('user_id', user.id)
          .gt('score', 0)
          .lt('score', 60)
          .order('score', { ascending: true })
          .limit(4);
        const weakAreas = ((weakRows ?? []) as { score: number; topics: { title: string } | null }[])
          .filter((r) => r.topics?.title)
          .map((r) => ({ title: r.topics!.title, mastery: r.score }));
        if (weakAreas.length > 0) context.weakAreas = weakAreas;
      }
    } catch (e) {
      reportServerError(e, { boundary: 'api/tutor', stage: 'weak-areas' });
    }

    // SESSION MEMORY (the amnesia fix): resolve the persistent (user, topic)
    // session this turn belongs to — the thread's own id when the client echoes
    // one, else the newest session within the 7-day window, else a fresh row.
    // Best-effort: a null resolution leaves the turn ephemeral (chat still
    // works, it just isn't remembered). The client is created HERE, in request
    // scope, and closed over by the stream's write-behind persist below
    // (cookies() is not reliably readable once the response is streaming).
    let session: ResolvedTutorSession | null = null;
    let sessionClient: ReturnType<typeof createClient> | null = null;
    if (isSupabaseConfigured) {
      try {
        sessionClient = createClient();
        session = await resolveSessionForTurn(sessionClient, {
          userId: burstUser.id,
          topicId: parsed.data.topicId,
          courseId: parsed.data.courseId,
          clientSessionId: parsed.data.sessionId,
          mode: isLiveTutorAvailable() ? 'live' : 'offline_coach',
          title: context.lessonContext?.title ?? null,
        });
      } catch (e) {
        reportServerError(e, { boundary: 'api/tutor', stage: 'session-resolve' });
      }
    }
    if (session) {
      context.sessionId = session.sessionId;
      // Continuity recap ONLY when the session already holds prior exchanges —
      // one deterministic line derived from persisted rows, never client text.
      if (session.resumed) {
        context.sessionRecap = {
          topicTitle: context.lessonContext?.title ?? null,
          missedCount: session.missedCount,
        };
      }
    }

    // Lesson carry-in (missed question or confused beat): already Zod-validated
    // + size-capped by TutorTurnBody; the prompt renderer dispatches on `kind`.
    if (parsed.data.context) {
      context.context = parsed.data.context;
    }

    const encoder = new TextEncoder();
    const usedAfterThisTurn = messagesUsedToday + 1;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          // Emit quota immediately so the UI can show remaining count.
          controller.enqueue(
            encoder.encode(
              sseFrame({ type: 'quota', used: usedAfterThisTurn, cap: dailyCap }),
            ),
          );
          let inTok = 0;
          let outTok = 0;
          // WRITE-BEHIND PERSISTENCE: when a session resolved, wrap the stream
          // so the completed exchange (server-observed user message + final
          // assistant text) is appended to it AFTER the last frame. Errors are
          // reported and swallowed — a failed persist never breaks the chat.
          const resolvedSession = session;
          const persistClient = sessionClient;
          const turnStream =
            resolvedSession && persistClient
              ? streamTutorTurnWithPersistence(parsed.data, context, async (exchange) => {
                  try {
                    await persistTutorExchange(persistClient, {
                      session: resolvedSession,
                      userMessage: exchange.userMessage,
                      assistantText: exchange.assistantText,
                      assessment: exchange.assessment,
                      tokensUsed: exchange.tokensUsed,
                      mode: exchange.mode,
                    });
                  } catch (e) {
                    reportServerError(e, { boundary: 'api/tutor', stage: 'session-persist' });
                  }
                })
              : streamTutorTurn(parsed.data, context);
          for await (const event of turnStream) {
            if (event.type === 'done') {
              inTok = event.inputTokens ?? 0;
              outTok = event.outputTokens ?? 0;
            }
            controller.enqueue(encoder.encode(sseFrame(event)));
          }
          // Persist the REAL token usage against this turn's ai_usage row (the
          // count row was inserted with 0/0 to enforce the cap). Server-side
          // metering via the admin client; best-effort so it never fails the turn.
          if (usageRowId && (inTok > 0 || outTok > 0) && isAdminConfigured()) {
            try {
              await createAdminClient()
                .from('ai_usage')
                .update({ input_tokens: inTok, output_tokens: outTok, model: serverEnv.ANTHROPIC_MODEL })
                .eq('id', usageRowId);
            } catch (e) {
              reportServerError(e, { boundary: 'api/tutor', stage: 'usage-persist' });
            }
          }
        } catch (e) {
          reportServerError(e, { boundary: 'api/tutor', stage: 'stream' });
          controller.enqueue(
            encoder.encode(
              sseFrame({
                type: 'error',
                message: 'The tutor encountered an unexpected error.',
                retryable: true,
              }),
            ),
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (e) {
    // Unexpected failure before the stream is established — return a shaped JSON
    // error so the client never sees an unhandled 500 with no body.
    reportServerError(e, { boundary: 'api/tutor' });
    return Response.json({ error: 'The tutor encountered an unexpected error.' }, { status: 500 });
  }
}

/**
 * RESUME-ON-OPEN: `GET /api/tutor?topic=<objectiveId>` (no `topic` = the
 * general room) returns the caller's active session for that topic —
 * `{ sessionId, messages }` — or `{ sessionId: null, messages: [] }` when there
 * is nothing to resume. The chat seeds its log (and its outgoing history) from
 * this, so reopening the sheet picks the thread back up instead of greeting
 * fresh.
 *
 * Owner-scoped read under the caller's own JWT (owner-only RLS); no paid-access
 * gate — reading YOUR OWN past conversation costs nothing and leaks nothing.
 * Every failure degrades to the empty shape: resume is best-effort by contract.
 */
export async function GET(req: NextRequest): Promise<Response> {
  const empty = { sessionId: null, messages: [] as { role: string; content: string }[] };
  const user = await getCachedUser();
  if (!user) {
    return Response.json({ error: 'Please sign in to use the tutor.' }, { status: 401 });
  }

  // Light burst limit — a cheap indexed read, but no endpoint goes unmetered.
  const limited = await enforceRateLimit('tutor-resume', user.id, 30, 60);
  if (limited) return limited;

  if (!isSupabaseConfigured) {
    return Response.json(empty, { headers: { 'Cache-Control': 'no-store' } });
  }

  // An invalid/non-uuid topic param resolves to the general room rather than 400:
  // the worst case is a fresh (empty) resume, never a broken open.
  const topicParam = req.nextUrl.searchParams.get('topic');
  const topicId = topicParam && Uuid.safeParse(topicParam).success ? topicParam : null;

  try {
    const active = await loadActiveSession(createClient(), user.id, topicId);
    return Response.json(active ?? empty, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    reportServerError(e, { boundary: 'api/tutor', stage: 'resume-load' });
    return Response.json(empty, { headers: { 'Cache-Control': 'no-store' } });
  }
}
