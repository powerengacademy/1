'use server';

import { headers } from 'next/headers';
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { PAPER_CODES, PAPER_META } from '@/contracts';
import { env, isSupabaseConfigured } from '@/lib/env';
import { isValidTimeZone } from '@/lib/dates';
import { createAdminClient } from '@/lib/supabase/admin';
import { createAuthClient, createClient, getCachedUser } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { checkRateLimit, clientIp } from '@/lib/security/rate-limit';
import { captureDeviceSession } from '@/lib/security/account-integrity';
import { reportServerError } from '@/lib/monitoring/report';
import { emailSchema, passwordSchema } from '@/modules/auth/schemas';

/**
 * @module modules/bank/buy
 * The buyer's account step on /start: email + password, created CONFIRMED and
 * signed in on the spot, so payment is the next screen (no inbox detour).
 *
 * Only for people on their way to paying: ordinary sign-ups (/signup) still
 * confirm their email (founder decision, 2026-12-05). Same pattern as the
 * onboarding funnel's createAccountFromFunnel: the service role ONLY mints the
 * confirmed user; every write after runs as the user under RLS.
 */

export interface BuyerState {
  ok: boolean;
  error?: string;
  /** Set when the email already has an account. */
  login?: boolean;
}

const Input = z.object({
  email: emailSchema,
  password: passwordSchema,
  paperCode: z.enum(PAPER_CODES),
  terms: z.literal('on', { errorMap: () => ({ message: 'Please agree to the Terms to continue.' }) }),
  timezone: z.string().max(64).optional(),
  company: z.string().max(0).optional(), // honeypot: humans never fill it
});

async function setPaper(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  paperCode: (typeof PAPER_CODES)[number],
  timezone?: string,
) {
  const classLevel = PAPER_META[paperCode].classLevel;
  const { data: course } = await supabase
    .from('courses')
    .select('id')
    .eq('class_level', classLevel)
    .eq('status', 'published')
    .maybeSingle();
  const courseId = (course as { id: string } | null)?.id;
  let paperId: string | null = null;
  if (courseId) {
    const { data: paper } = await supabase
      .from('papers')
      .select('id')
      .eq('course_id', courseId)
      .eq('code', paperCode)
      .maybeSingle();
    paperId = (paper as { id: string } | null)?.id ?? null;
  }
  const update: Database['public']['Tables']['profiles']['Update'] = {
    target_class: classLevel,
    target_paper: paperId,
    onboarded_at: new Date().toISOString(),
  };
  if (isValidTimeZone(timezone)) update.timezone = timezone;
  await supabase.from('profiles').update(update).eq('id', userId);
}

export async function createBuyerAccount(_prev: BuyerState, form: FormData): Promise<BuyerState> {
  if (!isSupabaseConfigured) return { ok: false, error: 'Accounts are not available right now.' };
  const parsed = Input.safeParse({
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
    paperCode: String(form.get('paperCode') ?? ''),
    terms: form.get('terms') ?? undefined,
    timezone: String(form.get('timezone') ?? '') || undefined,
    company: String(form.get('company') ?? ''),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Check your details and try again.' };
  }
  const { email, password, paperCode, timezone } = parsed.data;

  // Already signed in: just point their profile at the paper.
  const existing = await getCachedUser();
  if (existing) {
    try {
      await setPaper(createClient(), existing.id, paperCode, timezone);
    } catch (e) {
      reportServerError(e, { boundary: 'bank/createBuyerAccount', stage: 'existing' });
    }
    return { ok: true };
  }

  const limit = await checkRateLimit(`bank-buyer:${clientIp(headers())}`, 8, 3600);
  if (!limit.allowed) return { ok: false, error: 'Too many attempts. Try again in a little while.' };

  const admin = createAdminClient();
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createErr || !created.user) {
    return { ok: false, login: true, error: 'That email may already have an account. Log in to continue.' };
  }

  const { data: signIn, error: signInErr } = await createAuthClient().auth.signInWithPassword({ email, password });
  if (signInErr || !signIn.session) {
    return { ok: false, login: true, error: 'Your account was created. Log in to continue to payment.' };
  }

  // Writes run as the new user (token-bound client, no cookie read-after-write).
  const asUser = createSupabaseJsClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL!, env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${signIn.session.access_token}` } },
  }) as unknown as ReturnType<typeof createClient>;
  try {
    await setPaper(asUser, created.user.id, paperCode, timezone);
  } catch (e) {
    reportServerError(e, { boundary: 'bank/createBuyerAccount', stage: 'profile' });
  }
  await captureDeviceSession(created.user.id);
  return { ok: true };
}
