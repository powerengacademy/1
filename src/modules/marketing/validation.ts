import { z } from 'zod';
import { Locale } from '@/contracts';

/**
 * @module modules/marketing/validation
 * Pure Zod input schemas + result types for the marketing server actions.
 * Separated from actions.ts so the validation logic is importable in unit tests
 * without pulling in `server-only` / Supabase.
 */

/** Email capture form input. `source` tags where the signup happened. */
export const EmailCaptureInput = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  source: z.string().max(80).optional(),
  locale: Locale.optional(),
  /** Honeypot: must be empty. Bots fill hidden fields. */
  company: z.string().max(0).optional(),
});
export type EmailCaptureInput = z.infer<typeof EmailCaptureInput>;

/** Referral entry input — a referrer's email captures a code for sharing. */
export const ReferralEntryInput = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  source: z.string().max(80).optional(),
  company: z.string().max(0).optional(),
});
export type ReferralEntryInput = z.infer<typeof ReferralEntryInput>;

/** A discriminated action result the client form can render without throwing. */
export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** Flatten a ZodError into a single-message-per-field map. Pure. */
export function flattenFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !(key in out)) out[key] = issue.message;
  }
  return out;
}
