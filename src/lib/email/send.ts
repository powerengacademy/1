import 'server-only';
import { serverEnv } from '@/lib/env.server';

/**
 * @module lib/email/send
 * The single transactional-email primitive for Power Eng Academy. Talks to the
 * Resend REST API directly (no SDK dependency) so any server surface — the
 * weekly-report cron, a future receipt/welcome flow — sends through one place
 * with one verified sender.
 *
 * DOMAIN: powerengacademy.com is verified in Resend (SPF/DKIM/DMARC pass) and
 * sending is enabled. AUTH emails (magic link, password reset, OTP) are sent by
 * Supabase GoTrue, not this module — point Supabase Auth SMTP at Resend to brand
 * those too (wakeup checklist).
 *
 * FAILS SAFE: when RESEND_API_KEY / EMAIL_FROM are unset (keyless dev/preview, or
 * before the founder wires the key) sendEmail is a no-op returning null, so no
 * caller flow breaks. A configured-but-erroring send throws so the caller (which
 * is best-effort per-recipient) can log it without aborting the batch.
 */

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  /** Overrides the default EMAIL_FROM sender (e.g. a per-flow persona address). */
  from?: string;
  replyTo?: string;
}

/** True when a live sender is configured (key + verified from-address present). */
export function isEmailConfigured(): boolean {
  return Boolean(serverEnv.RESEND_API_KEY && serverEnv.EMAIL_FROM);
}

/**
 * Send one transactional email via Resend. Returns the provider message id, or
 * null when email is unconfigured (so dev/preview and pre-launch never break).
 */
export async function sendEmail(msg: EmailMessage): Promise<{ id: string } | null> {
  if (!serverEnv.RESEND_API_KEY || !serverEnv.EMAIL_FROM) return null;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serverEnv.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: msg.from ?? serverEnv.EMAIL_FROM,
      to: Array.isArray(msg.to) ? msg.to : [msg.to],
      subject: msg.subject,
      html: msg.html,
      ...(msg.text ? { text: msg.text } : {}),
      ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend send failed: ${res.status} ${body}`.trim());
  }
  return (await res.json()) as { id: string };
}
