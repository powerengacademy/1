'use server';
/**
 * Server actions for the learner app: sign-in/up flows that land in /coach, and saving
 * progress. Actions go through middleware, which refreshes an expiring session first.
 */
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env';
import { createAuthClient } from '@/lib/supabase/server';
import { checkRateLimit, clientIp } from '@/lib/security/rate-limit';
import { captureServerEvent } from '@/lib/analytics/capture';
import { captureDeviceSession } from '@/lib/security/account-integrity';
import { safeNextPath } from '@/lib/safe-next';
import { SITE } from '@/contracts';
import { emailSchema, passwordSchema } from '@/modules/auth/schemas';
import { overwriteProgress, writeProgress, type WriteResult } from './server';

export type AuthResult = { ok: false; error: string; field?: 'email' | 'password' | 'name' } | { ok: true; message?: string };

const HOME = '/app';

function origin(): string {
  if (process.env.NODE_ENV === 'production') return SITE.url.replace(/\/+$/, '');
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const h = headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'}`;
}

const nextPath = (raw: unknown) => {
  const p = safeNextPath(typeof raw === 'string' ? raw : null);
  return p && (p.startsWith('/app') || p.startsWith('/coach')) ? p : HOME;
};

/** Supabase's messages, said plainly. */
function plain(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match an account.';
  if (m.includes('email not confirmed')) return 'Confirm your email first: open the link we sent you, then sign in.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'There’s already an account with that email. Sign in instead.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a few minutes, then try again.';
  if (m.includes('password should')) return 'Choose a stronger password: at least 8 characters.';
  return message;
}

async function limited(key: string, n: number): Promise<boolean> {
  const r = await checkRateLimit(`${key}:${clientIp(headers())}`, n, 300);
  return !r.allowed;
}

export async function coachSignIn(input: { email: string; password: string; next?: string }): Promise<AuthResult> {
  if (!isSupabaseConfigured) return { ok: false, error: 'Sign-in is not configured on this server.' };
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, field: 'email', error: email.error.errors[0]?.message ?? 'Enter a valid email' };
  if (!input.password) return { ok: false, field: 'password', error: 'Enter your password' };
  if (await limited('signin', 12)) return { ok: false, error: 'Too many sign-in attempts. Wait a few minutes, then try again.' };
  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password: input.password });
  if (error) return { ok: false, field: 'password', error: plain(error.message) };
  await captureServerEvent({ event: 'signin_completed', userId: data.user?.id ?? null });
  await captureDeviceSession(data.user?.id ?? null);
  revalidatePath('/', 'layout');
  redirect(nextPath(input.next));
}

export async function coachSignUp(input: { name: string; email: string; password: string; next?: string }): Promise<AuthResult> {
  if (!isSupabaseConfigured) return { ok: false, error: 'Sign-up is not configured on this server.' };
  const name = z.string().trim().min(1).max(120).safeParse(input.name);
  if (!name.success) return { ok: false, field: 'name', error: 'Tell us your name' };
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, field: 'email', error: email.error.errors[0]?.message ?? 'Enter a valid email' };
  const pw = passwordSchema.safeParse(input.password);
  if (!pw.success) return { ok: false, field: 'password', error: pw.error.errors[0]?.message ?? 'Use at least 8 characters' };
  if (await limited('signup', 8)) return { ok: false, error: 'Too many sign-up attempts. Wait a few minutes, then try again.' };
  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: pw.data,
    options: { data: { full_name: name.data }, emailRedirectTo: `${origin()}/auth/callback?next=${encodeURIComponent(nextPath(input.next))}` },
  });
  if (error) return { ok: false, error: plain(error.message) };
  await captureServerEvent({ event: 'signup_completed', userId: data.user?.id ?? null });
  if (!data.session) return { ok: true, message: `We sent a confirmation link to ${email.data}. Open it on this device and you’ll land straight in your plan.` };
  revalidatePath('/', 'layout');
  redirect(nextPath(input.next));
}

export async function coachEmailLink(input: { email: string }): Promise<AuthResult> {
  if (!isSupabaseConfigured) return { ok: false, error: 'Sign-in is not configured on this server.' };
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, field: 'email', error: email.error.errors[0]?.message ?? 'Enter a valid email' };
  if (await limited('magiclink', 5)) return { ok: false, error: 'Too many requests. Wait a few minutes before asking for another link.' };
  const supabase = createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({ email: email.data, options: { emailRedirectTo: `${origin()}/auth/callback?next=${HOME}`, shouldCreateUser: false } });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes('signups not allowed') || m.includes('not found')) return { ok: false, field: 'email', error: 'No account uses that email yet. Create one instead.' };
    return { ok: false, error: plain(error.message) };
  }
  return { ok: true, message: `Check ${email.data}: the link signs you in on this device.` };
}

export async function coachResetPassword(input: { email: string }): Promise<AuthResult> {
  if (!isSupabaseConfigured) return { ok: false, error: 'Not configured on this server.' };
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, field: 'email', error: email.error.errors[0]?.message ?? 'Enter a valid email' };
  if (await limited('pwreset', 5)) return { ok: false, error: 'Too many requests. Wait a few minutes, then try again.' };
  const supabase = createAuthClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${origin()}/auth/callback?next=/coach/account%3Fset-password%3D1` });
  // Same answer whether or not the account exists (no account probing).
  return { ok: true, message: `If ${email.data} has an account, a reset link is on its way.` };
}

export async function coachSetPassword(input: { password: string }): Promise<AuthResult> {
  const pw = passwordSchema.safeParse(input.password);
  if (!pw.success) return { ok: false, field: 'password', error: pw.error.errors[0]?.message ?? 'Use at least 8 characters' };
  const supabase = createAuthClient();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return { ok: false, error: plain(error.message) };
  return { ok: true, message: 'Password updated.' };
}

export async function coachGoogle(next?: string): Promise<void> {
  if (!isSupabaseConfigured) redirect('/coach/sign-in?error=oauth');
  const supabase = createAuthClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origin()}/auth/callback?next=${encodeURIComponent(nextPath(next))}` },
  });
  if (error || !data?.url) redirect('/coach/sign-in?error=oauth');
  redirect(data.url);
}

export async function coachSignOut(): Promise<void> {
  if (isSupabaseConfigured) await createAuthClient().auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/coach/sign-in');
}

export async function saveProgress(input: unknown): Promise<WriteResult> {
  return writeProgress(input);
}

export async function resetProgress(input: unknown): Promise<{ ok: true; version: number } | { ok: false }> {
  return overwriteProgress(input);
}
