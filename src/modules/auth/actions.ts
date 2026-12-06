'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { safeNextPath } from '@/lib/safe-next';
import type { ClassLevel } from '@/contracts';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient, createAuthClient, getCachedUser } from '@/lib/supabase/server';
import {
  classStepSchema,
  forgotPasswordSchema,
  loginSchema,
  magicLinkSchema,
  phoneRequestSchema,
  phoneVerifySchema,
  resetPasswordSchema,
  signupSchema,
  updateProfileSchema,
} from './schemas';
import {
  type DiagnosticAnswer,
  diagnosticTopicSlugs,
  scoreDiagnostic,
} from './diagnostic';
import { selectRows, updateRow, upsertRows } from './db';
import { isValidTimeZone } from '@/lib/dates';
import { captureServerEvent } from '@/lib/analytics/capture';
import { reportServerError } from '@/lib/monitoring/report';
import { SITE } from '@/contracts';
import { checkRateLimit, clientIp } from '@/lib/security/rate-limit';
import { captureDeviceSession, clearActiveHolds } from '@/lib/security/account-integrity';
import { syncAccessWindowToExamDate } from '@/modules/payments/fulfillment';
import type { Database } from '@/lib/supabase/database.types';


type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
type MasteryInsert = Database['public']['Tables']['mastery']['Insert'];

/**
 * Server actions for auth/accounts/onboarding. Every action re-validates input
 * with Zod (never trusts the client) and runs under RLS via the anon server
 * client. Returns a discriminated result for form error rendering; navigation
 * is done with redirect() on success.
 */

export type ActionState = { ok: false; error: string } | { ok: true; message?: string };

const NOT_CONFIGURED: ActionState = {
  ok: false,
  error: 'Authentication is not configured yet. Add Supabase keys to continue.',
};

function getString(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
}

/** Absolute site origin for email redirect links. In PRODUCTION this is always
 *  the canonical domain — prod auth logs showed reset links being built from a
 *  stale NEXT_PUBLIC_SITE_URL (the retired powerengineerpro.ca), so auth links
 *  never trust that env in prod. Dev/preview keep the env/header behavior. */
function siteOrigin(): string {
  if (process.env.NODE_ENV === 'production') return SITE.url.replace(/\/+$/, '');
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? 'http';
  return `${proto}://${host}`;
}

export async function signInWithPassword(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = loginSchema.safeParse({
    email: getString(form, 'email'),
    password: getString(form, 'password'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Invalid credentials' };
  }

  // Brute-force protection: cap sign-in attempts per IP (fail-open).
  const signinRl = await checkRateLimit(`signin:${clientIp(headers())}`, 12, 300);
  if (!signinRl.allowed) {
    return { ok: false, error: 'Too many sign-in attempts. Please wait a few minutes, then try again.' };
  }

  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: error.message };

  await captureServerEvent({ event: 'signin_completed', userId: data.user?.id ?? null });
  // Record this device for account-integrity (best-effort; never blocks sign-in).
  await captureDeviceSession(data.user?.id ?? null);

  const next = getString(form, 'next');
  revalidatePath('/', 'layout');
  redirect(safeNextPath(next) ?? '/academy');
}

export async function signUpWithPassword(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = signupSchema.safeParse({
    fullName: getString(form, 'fullName'),
    email: getString(form, 'email'),
    password: getString(form, 'password'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Invalid sign-up details' };
  }

  // Abuse protection: cap automated account creation per IP (fail-open).
  const signupRl = await checkRateLimit(`signup:${clientIp(headers())}`, 8, 300);
  if (!signupRl.allowed) {
    return {
      ok: false,
      error: 'Too many sign-up attempts. Please wait a few minutes, then try again.',
    };
  }

  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${siteOrigin()}/auth/callback?next=/academy`,
    },
  });
  if (error) return { ok: false, error: error.message };

  await captureServerEvent({ event: 'signup_completed', userId: data.user?.id ?? null });

  // If email confirmation is required, there is no active session yet.
  if (!data.session) {
    return {
      ok: true,
      message: 'Check your email to confirm your account, then sign in.',
    };
  }

  revalidatePath('/', 'layout');
  // A direct sign-up lands on the choice page (Practice subscription | Start free | a
  // Pass), NOT the forced funnel — /academy routes a no-class/no-plan account to /pricing.
  redirect('/academy');
}

export async function signInWithMagicLink(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = magicLinkSchema.safeParse({ email: getString(form, 'email') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Enter a valid email' };
  }

  // Abuse protection: magic-link sends an email per call — cap per IP (fail-open).
  const magicRl = await checkRateLimit(`magiclink:${clientIp(headers())}`, 5, 300);
  if (!magicRl.allowed) {
    return {
      ok: false,
      error: 'Too many requests. Please wait a few minutes before requesting another link.',
    };
  }

  const supabase = createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${siteOrigin()}/auth/callback?next=/academy` },
  });
  if (error) return { ok: false, error: error.message };

  return { ok: true, message: 'Magic link sent. Check your email to sign in.' };
}

/**
 * OAuth sign-in/up (Google / Apple). The SSR client stores the PKCE verifier in
 * cookies and returns the provider consent URL; we redirect the browser there.
 * The provider returns to /auth/callback?code=..., which exchanges the session
 * (same route email links use). New users get a profile via the DB trigger.
 */
export async function signInWithOAuthProvider(form: FormData): Promise<void> {
  if (!isSupabaseConfigured) redirect('/login?error=auth_callback');
  const provider = getString(form, 'provider');
  if (provider !== 'google' && provider !== 'apple') redirect('/login');
  const nextRaw = getString(form, 'next');
  const next = safeNextPath(nextRaw) ?? '/academy';

  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data?.url) {
    reportServerError(error ?? new Error('OAuth returned no URL'), {
      boundary: 'auth/oauth',
      stage: provider,
    });
    redirect('/login?error=auth_callback');
  }
  redirect(data.url);
}

/** Phone sign-in step 1: text a 6-digit code (creates the account on first use). */
export async function requestPhoneOtp(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = phoneRequestSchema.safeParse({ phone: getString(form, 'phone') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Enter a valid phone number' };
  }

  // Each call sends an SMS — cap per IP (fail-open), same posture as magic links.
  const rl = await checkRateLimit(`phoneotp:${clientIp(headers())}`, 5, 300);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many requests. Please wait a few minutes, then try again.' };
  }

  const supabase = createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({ phone: parsed.data.phone });
  if (error) {
    // Surfaced verbatim on purpose: "unsupported phone provider" means SMS is
    // not configured in Supabase yet, and hiding that just burns support time.
    reportServerError(error, { boundary: 'auth/phone', stage: 'signInWithOtp' });
    return { ok: false, error: error.message };
  }
  return { ok: true, message: 'Code sent — check your phone.' };
}

/** Phone sign-in step 2: verify the code and start the session. */
export async function verifyPhoneOtp(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = phoneVerifySchema.safeParse({
    phone: getString(form, 'phone'),
    token: getString(form, 'token'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Invalid code' };
  }

  const rl = await checkRateLimit(`phoneverify:${clientIp(headers())}`, 12, 300);
  if (!rl.allowed) {
    return { ok: false, error: 'Too many attempts. Please wait a few minutes, then try again.' };
  }

  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone: parsed.data.phone,
    token: parsed.data.token,
    type: 'sms',
  });
  if (error) return { ok: false, error: error.message };

  await captureServerEvent({ event: 'signin_completed', userId: data.user?.id ?? null });
  await captureDeviceSession(data.user?.id ?? null);

  const next = getString(form, 'next');
  revalidatePath('/', 'layout');
  redirect(safeNextPath(next) ?? '/academy');
}

/**
 * "Forgot password" — email a reset link. The link lands on /auth/callback (which
 * exchanges the recovery code into a session) and forwards to /reset-password where the
 * learner sets a new password. Returns a NEUTRAL message either way (no account
 * enumeration). The redirect base is siteOrigin() (prod = the configured site URL), but
 * Supabase also validates it against the dashboard's Redirect-URLs allow-list.
 */
export async function requestPasswordReset(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = forgotPasswordSchema.safeParse({ email: getString(form, 'email') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Enter a valid email' };
  }

  // Abuse protection: a reset sends an email per call — cap per IP (fail-open).
  const rl = await checkRateLimit(`pwreset:${clientIp(headers())}`, 5, 300);
  if (!rl.allowed) {
    return {
      ok: false,
      error: 'Too many requests. Please wait a few minutes before trying again.',
    };
  }

  const supabase = createAuthClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteOrigin()}/auth/callback?next=/reset-password`,
  });
  // The USER copy stays neutral (no enumeration) — but a delivery-side failure
  // (e.g. Supabase SMTP 535 when the Resend key rotated) must never vanish:
  // it broke every reset silently until a learner reported it.
  if (error) {
    reportServerError(error, { boundary: 'auth/forgot-password', stage: 'resetPasswordForEmail' });
  }

  // Neutral response regardless of whether the email exists (no enumeration).
  return {
    ok: true,
    message: 'If an account exists for that email, a password-reset link is on its way.',
  };
}

/**
 * Set a new password. Runs under the recovery session established by the reset link
 * (exchanged at /auth/callback). Requires an authenticated user; a stale/expired link has
 * no session, so we point the learner back to "Forgot password" rather than failing opaquely.
 */
export async function updatePassword(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = resetPasswordSchema.safeParse({ password: getString(form, 'password') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Choose a stronger password' };
  }

  const user = await getCachedUser();
  if (!user) {
    return {
      ok: false,
      error: 'Your reset link has expired. Request a new one from "Forgot password".',
    };
  }

  // MUST be the AUTH client: updateUser needs the session hydrated from the
  // auth cookies. The data client deliberately carries no auth session (static
  // bearer only), so on it auth.updateUser always throws "Auth session missing"
  // — which silently broke every password reset at the final step.
  const supabase = createAuthClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    reportServerError(error, { boundary: 'auth/reset-password', stage: 'updateUser' });
    return { ok: false, error: error.message };
  }

  revalidatePath('/', 'layout');
  redirect(safeNextPath(getString(form, 'next')) ?? '/academy');
}

/**
 * Self-clear an account-integrity HOLD ("this was me", from the SecurityHold
 * screen). Resolves the user's open blocks (logged resolved_by='self' so repeat
 * trips can escalate) and returns them to the app.
 */
export async function clearOwnHold(): Promise<void> {
  const user = await getCachedUser();
  if (user) await clearActiveHolds(user.id, 'self');
  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

/**
 * Store the learner's device timezone on their profile (fired once per page
 * load by TimezoneSync in the app shell). Day boundaries — streaks, study_days,
 * SRS "due today", daily targets — derive from this via lib/dates. Fire-and-
 * forget on the client: this action validates the zone (never stores an
 * arbitrary string), skips the write when the stored value already matches, and
 * NEVER throws — a timezone hiccup must never surface in the UI.
 */
export async function syncClientTimeZone(tz: unknown): Promise<void> {
  if (!isSupabaseConfigured) return;
  if (!isValidTimeZone(tz)) return;
  try {
    const user = await getCachedUser();
    if (!user) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('timezone')
      .eq('id', user.id)
      .maybeSingle();
    if ((data?.timezone ?? null) === tz) return; // already current — no write
    await updateRow(supabase, 'profiles', { timezone: tz }, { column: 'id', value: user.id });
  } catch {
    /* non-critical — the server falls back to UTC until the next sync */
  }
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) {
    const supabase = createAuthClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  redirect('/login');
}

/**
 * Persist onboarding: update the profile (target class, exam date, goal,
 * onboarded_at) and write baseline mastery rows from the diagnostic. We NEVER
 * persist diagnostic questions and NEVER mark content verified (CLAUDE.md §4.4).
 */
/**
 * Journey step 1 — class selection. Saves target class + optional exam date/goal
 * WITHOUT marking onboarding complete, then routes to the diagnostic.
 */
export async function saveTargetClass(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = classStepSchema.safeParse({
    targetClass: getString(form, 'targetClass'),
    examDate: getString(form, 'examDate'),
    goal: getString(form, 'goal'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Choose your target class' };
  }

  const supabase = createClient();
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  // The profiles row already exists (created by the handle_new_user trigger), so
  // UPDATE the learner own row (RLS: id = auth.uid()). Avoids the INSERT path.
  const update: ProfileUpdate = {
    target_class: parsed.data.targetClass,
    exam_date: parsed.data.examDate ? parsed.data.examDate : null,
    goal: parsed.data.goal ? parsed.data.goal : null,
  };
  try {
    await updateRow(supabase, 'profiles', update, { column: 'id', value: user.id });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }

  revalidatePath('/', 'layout');
  redirect('/onboarding/diagnostic');
}

/**
 * Journey step 2 — diagnostic placement. Writes the baseline mastery map for the
 * already-chosen target class, marks onboarding complete, then routes to the plan
 * + paywall. Never marks content verified (CLAUDE.md §4.4).
 */
export async function completeDiagnostic(_prev: ActionState, form: FormData): Promise<ActionState> {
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
  if (!targetClass) redirect('/onboarding/class');

  const update: ProfileUpdate = { onboarded_at: new Date().toISOString() };
  try {
    await updateRow(supabase, 'profiles', update, { column: 'id', value: user.id });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }

  // Baseline is best-effort by design (empty catalog etc. skip gracefully) —
  // a write failure is logged but never blocks completing onboarding.
  try {
    await writeDiagnosticBaseline(supabase, user.id, targetClass, getString(form, 'diagnostic'));
  } catch (e) {
    reportServerError(e, { boundary: 'auth/completeDiagnostic', stage: 'baseline' });
  }

  revalidatePath('/', 'layout');
  redirect('/onboarding/plan');
}

export async function updateProfile(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = updateProfileSchema.safeParse({
    fullName: getString(form, 'fullName'),
    displayName: getString(form, 'displayName'),
    targetClass: getString(form, 'targetClass'),
    examDate: getString(form, 'examDate'),
    goal: getString(form, 'goal'),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Invalid profile details' };
  }

  const supabase = createClient();
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const profileUpdate: ProfileUpdate = {
    full_name: parsed.data.fullName ? parsed.data.fullName : null,
    display_name: parsed.data.displayName ? parsed.data.displayName : null,
    exam_date: parsed.data.examDate ? parsed.data.examDate : null,
    goal: parsed.data.goal ? parsed.data.goal : null,
  };
  // Never CLEAR an existing target class from the account form — nulling it would
  // bounce an onboarded learner back into the journey. Only set when provided.
  if (parsed.data.targetClass) profileUpdate.target_class = parsed.data.targetClass as ClassLevel;
  try {
    await updateRow(supabase, 'profiles', profileUpdate, { column: 'id', value: user.id });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save. Please try again.' };
  }

  // Confirming/updating the exam date re-syncs the access window to cover it
  // (6-month floor, exam + 30-day grace, 9-month cap). Best-effort — a sync
  // hiccup must never fail the profile save.
  try {
    await syncAccessWindowToExamDate(user.id, parsed.data.examDate || null);
  } catch {
    // best-effort
  }

  revalidatePath('/account');
  return { ok: true, message: 'Profile updated.' };
}

/**
 * Map the diagnostic result to real topics for the target class and upsert
 * baseline `mastery` rows. Topics that don't exist yet (empty catalog) are
 * skipped gracefully — onboarding still succeeds. Best-effort: never blocks the
 * profile update.
 */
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
    return; // malformed payload — skip baseline, keep onboarding success
  }

  const baselines = scoreDiagnostic(answers);
  if (baselines.length === 0) return;

  // Resolve diagnostic topic slugs to real topic ids for the target class.
  // Two-step (course ids, then topics) to keep the typed query simple.
  const courses = await selectRows(supabase, 'courses', {
    eq: { column: 'class_level', value: targetClass },
  });
  if (courses.length === 0) return; // no seeded catalog yet — graceful

  // topics.slug is unique only per-course, so scope to the ONE canonical course
  // for the class (lowest sort_order) — gathering topics across every course of
  // the class could collide on a shared slug and mis-map the baseline.
  const canonical = courses.slice().sort((a, b) => a.sort_order - b.sort_order)[0]!;
  const topics = (
    await selectRows(supabase, 'topics', {
      eq: { column: 'course_id', value: canonical.id },
    })
  ).filter((t) => diagnosticTopicSlugs().includes(t.slug));

  if (topics.length === 0) return; // no seeded topics yet — graceful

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
