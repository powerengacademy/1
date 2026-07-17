'use server';

import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import type { ClassLevel } from '@/contracts';
import { env, isSupabaseConfigured } from '@/lib/env';
import { createClient, createAuthClient, getCachedUser } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { reportServerError } from '@/lib/monitoring/report';
import { DbError, insertRows, updateRow, upsertRows } from '@/modules/auth/db';
import {
  type DiagnosticAnswer,
  diagnosticTopicSlugs,
  scoreDiagnostic,
} from '@/modules/auth/diagnostic';
import { selectRows } from '@/modules/auth/db';
import { captureDeviceSession } from '@/lib/security/account-integrity';
import type { Database } from '@/lib/supabase/database.types';
import {
  nameStepSchema,
  personaStepSchema,
  classDateStepSchema,
  paceStepSchema,
  revealEmailSchema,
  createAccountSchema,
} from './schemas';
import { isPace, validateTargetDate } from './pacing';
import { loadUserTimeZone } from '@/modules/auth/timezone';
import { isValidTimeZone, resolveUserTimeZone, todayInTimeZone } from '@/lib/dates';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
type MasteryInsert = Database['public']['Tables']['mastery']['Insert'];
type EmailSubscriberInsert = Database['public']['Tables']['email_subscribers']['Insert'];

/**
 * @module modules/onboarding/actions
 * Server actions for the redesigned aspiration-funnel onboarding. Each action
 * re-validates with Zod at the trust boundary and writes via the RLS server
 * client. CRITICALLY, these WRAP the existing engine wiring rather than forking
 * it: diagnostic scoring reuses scoreDiagnostic/diagnosticTopicSlugs and writes
 * the SAME baseline `mastery` rows + onboarded_at that completeDiagnostic did, so
 * the (app) journey gate and learning engine keep working unchanged.
 *
 * Each step is its own action so the journey can be a real multi-screen flow with
 * client-driven transitions; the *persistence* is identical to the legacy flow.
 */

export type ActionState =
  | { ok: false; error: string }
  | { ok: true; message?: string; data?: Record<string, unknown> };

const NOT_CONFIGURED: ActionState = {
  ok: false,
  error: 'Onboarding is not configured yet. Add Supabase keys to continue.',
};

function getString(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
}

async function updateProfile(update: ProfileUpdate): Promise<ActionState> {
  const supabase = createClient();
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Your session has expired. Please sign in again.' };
  try {
    await updateRow(supabase, 'profiles', update, { column: 'id', value: user.id });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }
  // NOTE: intentionally NO revalidatePath here. These step actions run mid-flow
  // from the client orchestrator; revalidating the layout would re-render the
  // /onboarding server component and (once onboarded_at is set) redirect to
  // /learn BEFORE the reveal can show. The client controls navigation; the final
  // /learn link revalidates naturally on navigation.
  return { ok: true };
}

/** Step 1 — aspiration welcome: persist the first name (also into full_name when blank). */
export async function saveName(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const parsed = nameStepSchema.safeParse({ firstName: getString(form, 'firstName') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Tell us your first name' };
  }
  const res = await updateProfile({ first_name: parsed.data.firstName });
  if (!res.ok) return res;
  return { ok: true, data: { firstName: parsed.data.firstName } };
}

/** Step 2 — persona detect: persist the persona (tailors copy only). */
export async function savePersona(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const parsed = personaStepSchema.safeParse({ persona: getString(form, 'persona') });
  if (!parsed.success) {
    return { ok: false, error: 'Choose what brings you here' };
  }
  const res = await updateProfile({ persona: parsed.data.persona });
  if (!res.ok) return res;
  return { ok: true, data: { persona: parsed.data.persona } };
}

/**
 * Step 3+4 — class + honest target date. Persists target_class and exam_date
 * (same columns the legacy saveTargetClass used). When the date is sooner than
 * the realistic minimum we STILL save it but return the honest verdict so the UI
 * can reflect the truth and offer the proposed date.
 */
export async function saveClassAndDate(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const parsed = classDateStepSchema.safeParse({
    targetClass: getString(form, 'targetClass'),
    targetDate: getString(form, 'targetDate'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Choose your target class' };
  }

  const targetDate = parsed.data.targetDate || '';
  const res = await updateProfile({
    target_class: parsed.data.targetClass,
    exam_date: targetDate ? targetDate : null,
  });
  if (!res.ok) return res;

  // Honest date check (readiness unknown pre-diagnostic — use a conservative 0),
  // anchored to the learner's own calendar day (stored timezone; UTC until synced).
  let verdict: ReturnType<typeof validateTargetDate> | null = null;
  if (targetDate) {
    const user = await getCachedUser();
    const tz = user ? await loadUserTimeZone(createClient(), user.id) : null;
    const today = todayInTimeZone(resolveUserTimeZone(tz));
    verdict = validateTargetDate(
      { classLevel: parsed.data.targetClass, readiness: 0, from: today },
      targetDate,
    );
  }

  return {
    ok: true,
    data: {
      targetClass: parsed.data.targetClass,
      targetDate,
      verdict: verdict ?? { ok: true },
    },
  };
}

/**
 * Step 5+6 — calibrate (diagnostic) + analyzing. Writes baseline mastery and
 * marks onboarding complete — IDENTICAL persistence to the legacy
 * completeDiagnostic, so the engine + journey gate are unaffected. Does NOT
 * redirect (the reveal renders in-flow); returns the readiness inputs the reveal
 * needs are computed server-side on the plan/reveal page from the real engine.
 */
export async function submitDiagnostic(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const supabase = createClient();
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const profileRes = await supabase
    .from('profiles')
    .select('target_class')
    .eq('id', user.id)
    .maybeSingle();
  const targetClass = (profileRes.data as { target_class: ClassLevel | null } | null)?.target_class;
  if (!targetClass) return { ok: false, error: 'Choose your target class first.' };

  try {
    await updateRow(
      supabase,
      'profiles',
      { onboarded_at: new Date().toISOString() },
      { column: 'id', value: user.id },
    );
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }

  // Baseline is best-effort by design (empty catalog etc. skip gracefully) —
  // a write failure is logged but never blocks completing onboarding.
  try {
    await writeDiagnosticBaseline(supabase, user.id, targetClass, getString(form, 'diagnostic'));
  } catch (e) {
    reportServerError(e, { boundary: 'onboarding/submitDiagnostic', stage: 'baseline' });
  }

  // No revalidatePath: see updateProfile — revalidating mid-flow would redirect
  // /onboarding to /learn before the reveal renders. The reveal is fetched via a
  // separate read action; navigation to /learn happens explicitly at the end.
  return { ok: true };
}

/** Step 7 — commit a study pace at the reveal (honest pacing). */
export async function savePace(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const parsed = paceStepSchema.safeParse({ pace: getString(form, 'pace') });
  if (!parsed.success) return { ok: false, error: 'Pick a pace to continue' };
  const res = await updateProfile({ study_pace: parsed.data.pace });
  if (!res.ok) return res;
  return { ok: true, data: { pace: parsed.data.pace } };
}

/**
 * Reveal email capture — the segmented lead list. Captures the email BEFORE the
 * paywall WITH context (class, readiness, target date, pace, persona, where they
 * stopped) so non-buyers are still nurturable. Reuses the SAME email_subscribers
 * table; idempotent on duplicate (treated as success, never leaks membership).
 *
 * Context is read server-side from the learner's own profile + the form (pace),
 * so the client cannot spoof another learner's segmentation.
 */
export async function captureRevealEmail(_prev: ActionState, form: FormData): Promise<ActionState> {
  const parsed = revealEmailSchema.safeParse({
    email: getString(form, 'email'),
    consent: getString(form, 'consent'),
    stoppedAt: getString(form, 'stoppedAt') || undefined,
    company: getString(form, 'company'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Enter a valid email' };
  }
  // Honeypot tripped — pretend success, write nothing.
  if (parsed.data.company) return { ok: true, message: 'Saved.' };

  if (!isSupabaseConfigured) {
    return { ok: true, message: 'Saved (preview mode — connect Supabase to persist).' };
  }

  const supabase = createClient();
  const user = await getCachedUser();

  // Pull the segmentation context from the learner's own row (server-trusted).
  let targetClass: ClassLevel | null = null;
  let persona: string | null = null;
  let targetDate: string | null = null;
  let pace: string | null = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('target_class, persona, exam_date, study_pace')
      .eq('id', user.id)
      .maybeSingle();
    const row = data as {
      target_class: ClassLevel | null;
      persona: string | null;
      exam_date: string | null;
      study_pace: string | null;
    } | null;
    targetClass = row?.target_class ?? null;
    persona = row?.persona ?? null;
    targetDate = row?.exam_date ?? null;
    pace = row?.study_pace ?? null;
  }

  const readinessRaw = getString(form, 'readiness');
  const readiness = readinessRaw ? Number.parseInt(readinessRaw, 10) : null;

  const payload: EmailSubscriberInsert = {
    email: parsed.data.email,
    user_id: user?.id ?? null,
    source: 'onboarding_reveal',
    status: 'pending',
    consent: Boolean(parsed.data.consent),
    target_class: targetClass,
    diagnostic_readiness: readiness != null && Number.isFinite(readiness) ? readiness : null,
    target_date: targetDate,
    study_pace: pace,
    persona,
    stopped_at: parsed.data.stoppedAt ?? 'reveal',
  };

  // Plain INSERT, duplicate-as-success. NOT an upsert: the anonymous role has
  // (deliberately) no UPDATE/SELECT policy on email_subscribers, and Postgres
  // rejects ANY `ON CONFLICT` arm under that policy shape even when no conflict
  // occurs — verified live against the prod schema. First capture wins; a
  // duplicate (23505, via DbError.code) reads as success so responses never leak
  // list membership.
  try {
    await insertRows(supabase, 'email_subscribers', [payload]);
  } catch (e) {
    if (!(e instanceof DbError && e.code === '23505')) {
      return { ok: false, error: 'Could not save your email. Please try again.' };
    }
  }
  return { ok: true, message: 'Saved — your full path is ready.' };
}

/**
 * END-OF-FUNNEL ACCOUNT CREATION (the anonymous-first model). The whole funnel
 * runs anonymously in client state; this single action, fired at peak investment
 * right after the pathway reveal, creates the account AND persists everything the
 * engine expects (profile + onboarded_at + diagnostic baseline mastery).
 *
 * NO email-verification wall: we create the user CONFIRMED via the SERVICE-ROLE
 * admin client (server-only — never exposed to the client) using
 * auth.admin.createUser({ email_confirm: true }), then immediately establish a
 * session with signInWithPassword. The account writes then run as the just-
 * signed-in user under RLS (anon client + their JWT) — the service role is used
 * ONLY to mint the confirmed user, never to serve user-scoped writes.
 *
 * If the learner is ALREADY authed-but-not-onboarded (they had an account and
 * walked the funnel), we COMPLETE that existing account instead of creating a
 * duplicate — detected via getCachedUser before touching the admin client.
 */
export async function createAccountFromFunnel(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = createAccountSchema.safeParse({
    email: getString(form, 'email'),
    password: getString(form, 'password'),
    firstName: getString(form, 'firstName'),
    persona: getString(form, 'persona'),
    targetClass: getString(form, 'targetClass'),
    paperCode: getString(form, 'paperCode'),
    targetDate: getString(form, 'targetDate'),
    pace: getString(form, 'pace'),
    diagnostic: getString(form, 'diagnostic'),
    timezone: getString(form, 'timezone'),
    consent: getString(form, 'consent'),
    company: getString(form, 'company'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Check your details and try again.' };
  }
  // Honeypot tripped — pretend success, write nothing (never reveal the trap).
  if (parsed.data.company) return { ok: true };

  const {
    email,
    password,
    firstName,
    persona,
    targetClass,
    targetDate,
    pace,
    diagnostic,
    consent,
  } = parsed.data;

  // If they're already signed in (authed-but-not-onboarded walking the funnel),
  // complete their EXISTING account — never create a duplicate. Their cookie is
  // already present, so the standard RLS data client identifies them.
  const existing = await getCachedUser();
  let userId: string;
  // The RLS data client used for the account writes. For an existing session it's
  // the cookie-backed client; for a brand-new account it's bound to the just-
  // minted session's access token (deterministic — no cookie read-after-write).
  let supabase: ReturnType<typeof createClient>;

  if (existing) {
    userId = existing.id;
    supabase = createClient();
  } else {
    // Mint a CONFIRMED user with the service-role admin client (server-only — the
    // key never leaves the server and is never returned to the client). This is
    // how we skip the email-verification wall: the user is created confirmed.
    const admin = createAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: firstName },
    });
    if (createErr || !created.user) {
      // Friendly collision message — never leak whether the email exists beyond a
      // normal signup-collision hint; just point them to logging in.
      return {
        ok: false,
        error: 'That email may already have an account. Try logging in instead.',
      };
    }
    userId = created.user.id;

    // Establish a real session: the AUTH client signs in and writes the session
    // cookies, so the learner is signed in immediately (no verification wall).
    const auth = createAuthClient();
    const { data: signIn, error: signInErr } = await auth.auth.signInWithPassword({
      email,
      password,
    });
    if (signInErr || !signIn.session) {
      return {
        ok: false,
        error: 'Your account was created — please log in to continue.',
      };
    }

    // Build the data client bound to the NEW session's access token directly, so
    // the writes below run under THIS user's RLS context deterministically (not
    // dependent on a cookie read-after-write within the same action). Holds no
    // refresh token and does no session management — it can never rotate a token.
    supabase = createSupabaseJsClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
        global: { headers: { Authorization: `Bearer ${signIn.session.access_token}` } },
      },
    );
  }

  // Resolve the chosen paper code (e.g. '4A','3A1') to its paper UUID within the
  // target class's published course, so the learner's path is scoped to the PAPER
  // they picked, not the whole class. Best-effort + case-insensitive; a miss just
  // leaves target_paper null (= whole class), never blocks account creation.
  let targetPaperId: string | null = null;
  const paperCode = parsed.data.paperCode?.trim();
  if (paperCode) {
    const { data: courseRow } = await supabase
      .from('courses')
      .select('id')
      .eq('class_level', targetClass)
      .eq('status', 'published')
      .maybeSingle();
    const courseId = (courseRow as { id: string } | null)?.id;
    if (courseId) {
      const { data: paperRow } = await supabase
        .from('papers')
        .select('id')
        .eq('course_id', courseId)
        .ilike('code', paperCode)
        .maybeSingle();
      targetPaperId = (paperRow as { id: string } | null)?.id ?? null;
    }
  }

  // Writes run as the signed-in user under RLS. The profiles row already exists
  // (handle_new_user trigger fires on account creation), so UPDATE it.
  const update: ProfileUpdate = {
    first_name: firstName,
    persona: persona || null,
    target_class: targetClass,
    target_paper: targetPaperId,
    exam_date: targetDate ? targetDate : null,
    study_pace: isPace(pace) ? pace : null,
    onboarded_at: new Date().toISOString(),
  };
  // Seed the day-boundary timezone at creation (validated IANA only — a bad
  // value is simply dropped; the shell's TimezoneSync re-syncs on first load).
  if (isValidTimeZone(parsed.data.timezone)) update.timezone = parsed.data.timezone;
  try {
    await updateRow(supabase, 'profiles', update, { column: 'id', value: userId });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }

  // Write the SAME baseline mastery the engine expects (reuses the shared writer).
  // Best-effort by design — logged, never blocks the just-created account.
  try {
    await writeDiagnosticBaseline(supabase, userId, targetClass, diagnostic);
  } catch (e) {
    reportServerError(e, { boundary: 'onboarding/createAccountFromFunnel', stage: 'baseline' });
  }

  // Honor the marketing opt-in: only when the learner EXPRESSLY checked it (CASL).
  // Mirrors the captureRevealEmail payload so the subscriber is segmented the same.
  if (consent) {
    const subscriber: EmailSubscriberInsert = {
      email,
      user_id: userId,
      source: 'onboarding_account',
      status: 'pending',
      consent: true,
      target_class: targetClass,
      target_date: targetDate ? targetDate : null,
      study_pace: isPace(pace) ? pace : null,
      persona: persona || null,
      stopped_at: 'account',
    };
    // Best-effort: a failed opt-in write must not fail account creation.
    try {
      await upsertRows(supabase, 'email_subscribers', [subscriber], { onConflict: 'email' });
    } catch (e) {
      reportServerError(e, { boundary: 'onboarding/createAccountFromFunnel', stage: 'opt-in' });
    }
  }

  // Record this device for account-integrity (best-effort; never blocks signup).
  await captureDeviceSession(userId);

  return { ok: true, message: 'Your path is saved.' };
}

// ---- shared diagnostic baseline writer (mirrors auth/actions.writeDiagnosticBaseline) ----

async function writeDiagnosticBaseline(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  targetClass: ClassLevel,
  diagnosticRaw: string | undefined,
): Promise<void> {
  if (!diagnosticRaw) return;

  let answers: DiagnosticAnswer[] = [];
  try {
    const raw = JSON.parse(diagnosticRaw) as unknown;
    if (Array.isArray(raw)) {
      answers = raw
        .filter(
          (a): a is DiagnosticAnswer =>
            typeof a === 'object' &&
            a !== null &&
            typeof (a as DiagnosticAnswer).questionId === 'string' &&
            typeof (a as DiagnosticAnswer).selectedIndex === 'number',
        )
        .map((a) => ({ questionId: a.questionId, selectedIndex: a.selectedIndex }));
    }
  } catch {
    return;
  }

  const baselines = scoreDiagnostic(answers);
  if (baselines.length === 0) return;

  const courses = await selectRows(supabase, 'courses', {
    eq: { column: 'class_level', value: targetClass },
  });
  if (courses.length === 0) return;

  const canonical = courses.slice().sort((a, b) => a.sort_order - b.sort_order)[0]!;
  const topics = (
    await selectRows(supabase, 'topics', {
      eq: { column: 'course_id', value: canonical.id },
    })
  ).filter((t) => diagnosticTopicSlugs().includes(t.slug));
  if (topics.length === 0) return;

  const slugToId = new Map(topics.map((t) => [t.slug, t.id]));
  const now = new Date().toISOString();

  const rows = baselines
    .map((b): MasteryInsert | null => {
      const topicId = slugToId.get(b.topicSlug);
      if (!topicId) return null;
      return {
        user_id: userId,
        topic_id: topicId,
        score: b.score,
        attempts_count: b.total,
        last_practiced_at: now,
        updated_at: now,
      };
    })
    .filter((r): r is MasteryInsert => r !== null);

  if (rows.length === 0) return;
  await upsertRows(supabase, 'mastery', rows, { onConflict: 'user_id,topic_id' });
}
