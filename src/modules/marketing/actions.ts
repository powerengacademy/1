'use server';

import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import {
  EmailCaptureInput,
  ReferralEntryInput,
  flattenFieldErrors,
  type ActionResult,
} from './validation';
import { generateReferralCode } from './referral';

type SupabaseClient = ReturnType<typeof createClient>;
type Tables = Database['public']['Tables'];
type EmailSubscriberInsert = Tables['email_subscribers']['Insert'];
type ReferralInsert = Tables['referrals']['Insert'];

/**
 * Typed insert helper. The generated `Database` type (owned by the foundation,
 * not modifiable here) lacks the `__InternalSupabase` marker that postgrest-js
 * v2 uses to resolve `.insert()` argument types, so the builder types the value
 * as `never[]`. We validate the payload against the generated `Insert` type at
 * the call site and bridge that single typing gap here — no `any`, schema-checked.
 */
async function insertRow<T extends keyof Tables>(
  supabase: SupabaseClient,
  table: T,
  values: Tables[T]['Insert'],
): Promise<{ error: { code?: string } | null }> {
  const builder = supabase.from(table) as unknown as {
    insert: (v: Tables[T]['Insert']) => Promise<{ error: { code?: string } | null }>;
  };
  return builder.insert(values);
}

/**
 * @module modules/marketing/actions
 * Server actions for marketing growth surfaces:
 *  - captureEmail: inserts into `email_subscribers` with status 'pending'
 *    (double-opt-in: a later confirmation flow flips it to 'subscribed').
 *  - createReferralEntry: captures a referrer email and mints a share code.
 *
 * Both honour the EmailSubscriber/Referral contracts and degrade gracefully
 * when Supabase is not configured (CI / first run) instead of throwing.
 */

/** Parse FormData OR a plain object into a record of strings. */
function toRecord(input: FormData | Record<string, unknown>): Record<string, unknown> {
  if (input instanceof FormData) return Object.fromEntries(input.entries());
  return input;
}

/**
 * Capture an email into `email_subscribers` with status 'pending'.
 * Idempotent at the UX level: a duplicate email is treated as success so we
 * never leak whether an address is already on the list.
 */
export async function captureEmail(
  input: FormData | Record<string, unknown>,
): Promise<ActionResult> {
  const parsed = EmailCaptureInput.safeParse(toRecord(input));
  if (!parsed.success) {
    return { ok: false, message: 'Please check the form.', fieldErrors: flattenFieldErrors(parsed.error) };
  }
  // Honeypot tripped — pretend success, write nothing.
  if (parsed.data.company) {
    return { ok: true, message: 'Thanks! Check your inbox to confirm.' };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: true,
      message: 'Thanks! (Email capture is in preview — connect Supabase to persist.)',
    };
  }

  try {
    const supabase = createClient();
    const payload: EmailSubscriberInsert = {
      email: parsed.data.email,
      source: parsed.data.source ?? 'landing',
      locale: parsed.data.locale ?? 'en',
      status: 'pending',
    };
    const { error } = await insertRow(supabase, 'email_subscribers', payload);

    if (error) {
      // 23505 = unique_violation: already subscribed. Treat as success.
      if (error.code === '23505') {
        return { ok: true, message: 'You are already on the list — thanks!' };
      }
      return { ok: false, message: 'Something went wrong. Please try again.' };
    }

    return { ok: true, message: 'Thanks! Check your inbox to confirm your subscription.' };
  } catch {
    return { ok: false, message: 'Something went wrong. Please try again.' };
  }
}

/**
 * Create a basic referral entry. Captures the referrer's email (also subscribed
 * as 'pending') and returns a freshly minted share code. The referral row is
 * written only for authenticated users (referrer_id is required + RLS-scoped);
 * for anonymous visitors we still mint + return a code and capture the email,
 * which a later sign-up can attach.
 */
export async function createReferralEntry(
  input: FormData | Record<string, unknown>,
): Promise<ActionResult<{ code: string }>> {
  const parsed = ReferralEntryInput.safeParse(toRecord(input));
  if (!parsed.success) {
    return { ok: false, message: 'Please check the form.', fieldErrors: flattenFieldErrors(parsed.error) };
  }
  if (parsed.data.company) {
    return { ok: true, message: 'Thanks!', data: { code: generateReferralCode() } };
  }

  const code = generateReferralCode();

  if (!isSupabaseConfigured) {
    return {
      ok: true,
      message: 'Here is your referral code (preview mode).',
      data: { code },
    };
  }

  try {
    const supabase = createClient();

    // Always capture the email for lifecycle nurture.
    const subscriber: EmailSubscriberInsert = {
      email: parsed.data.email,
      source: parsed.data.source ?? 'referral',
      status: 'pending',
    };
    await insertRow(supabase, 'email_subscribers', subscriber);

    // If the visitor is signed in, persist a real referral row keyed to them.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const referral: ReferralInsert = {
        referrer_id: user.id,
        code,
        status: 'pending',
      };
      const { error } = await insertRow(supabase, 'referrals', referral);
      if (error && error.code !== '23505') {
        return { ok: false, message: 'Could not create your referral link. Please try again.' };
      }
    }

    return {
      ok: true,
      message: 'Your referral link is ready — share it to earn rewards.',
      data: { code },
    };
  } catch {
    return { ok: false, message: 'Something went wrong. Please try again.' };
  }
}
