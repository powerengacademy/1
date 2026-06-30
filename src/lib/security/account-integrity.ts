import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clientIp } from './rate-limit';
import {
  INTEGRITY,
  assessAccount,
  deviceHash,
  type SessionRecord,
} from './account-integrity-core';

/**
 * @module lib/security/account-integrity (server)
 * Account-sharing + abuse detection (I/O layer). We record one session per
 * (user, device) with IP + coarse geo on login, then assess how many distinct
 * devices/locations an account is used from in a rolling window. Egregious
 * sharing trips a HOLD (an open 'block' flag) that pauses the account until the
 * learner self-clears ("this was me") or the founder reviews it. The pure
 * detection logic + thresholds live in ./account-integrity-core (unit-tested).
 *
 * Posture (founder-tunable): warn first, hard-pause only when egregious, and
 * always offer a one-click self-clear + appeal — so a false positive never
 * hard-locks a real paying customer. The per-user learner model degrading under
 * sharing is the honest natural deterrent on top of this.
 */

// Re-export the pure core so callers can import everything from one place.
export {
  INTEGRITY,
  assessAccount,
  deviceHash,
  type SessionRecord,
  type FlagDraft,
} from './account-integrity-core';

/** Coarse geo from the proxy (Vercel) headers — null off-platform/local. */
export function geoFromHeaders(h: { get(name: string): string | null }): {
  country: string | null;
  region: string | null;
} {
  return {
    country: h.get('x-vercel-ip-country'),
    region: h.get('x-vercel-ip-country-region'),
  };
}

/**
 * Record a login's session and assess the account. Best-effort: any failure is
 * swallowed so integrity bookkeeping can NEVER block a legitimate sign-in.
 */
export async function recordLoginSession(input: {
  userId: string;
  deviceId: string;
  ip: string | null;
  country: string | null;
  region: string | null;
  userAgent: string | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const dh = deviceHash(input.deviceId);
    const nowIso = new Date().toISOString();

    await admin.from('user_sessions').upsert(
      {
        user_id: input.userId,
        device_hash: dh,
        ip: input.ip,
        country: input.country,
        region: input.region,
        user_agent: input.userAgent,
        last_seen_at: nowIso,
      },
      { onConflict: 'user_id,device_hash' },
    );

    const sinceIso = new Date(
      Date.now() - INTEGRITY.windowHours * 3_600_000,
    ).toISOString();
    const { data } = await admin
      .from('user_sessions')
      .select('device_hash, country, last_seen_at')
      .eq('user_id', input.userId)
      .eq('revoked', false)
      .gte('last_seen_at', sinceIso);

    const sessions: SessionRecord[] = (data ?? []).map((r) => ({
      deviceHash: r.device_hash,
      country: r.country,
      lastSeenMs: Date.parse(r.last_seen_at),
    }));
    const { flags } = assessAccount(sessions, Date.now());
    if (flags.length === 0) return;

    // Respect a recent self-clear: suppress NEW holds (severity 'block') during the
    // cooldown so a legitimate multi-device / travelling learner isn't re-held on
    // every login by the same still-recent sessions. Warns are still logged.
    const cooldownIso = new Date(
      Date.now() - INTEGRITY.selfClearCooldownHours * 3_600_000,
    ).toISOString();
    const { data: recentClear } = await admin
      .from('account_flags')
      .select('id')
      .eq('user_id', input.userId)
      .eq('resolved_by', 'self')
      .gte('resolved_at', cooldownIso)
      .limit(1);
    const inCooldown = Boolean(recentClear && recentClear.length > 0);
    const effectiveFlags = inCooldown ? flags.filter((f) => f.severity !== 'block') : flags;
    if (effectiveFlags.length === 0) return;

    // Don't re-log a flag of the same type+severity while one is still open.
    const { data: open } = await admin
      .from('account_flags')
      .select('type, severity')
      .eq('user_id', input.userId)
      .is('resolved_at', null);
    const existing = new Set((open ?? []).map((f) => `${f.type}:${f.severity}`));
    const toInsert = effectiveFlags
      .filter((f) => !existing.has(`${f.type}:${f.severity}`))
      .map((f) => ({
        user_id: input.userId,
        type: f.type,
        severity: f.severity,
        detail: f.detail,
      }));
    if (toInsert.length > 0) await admin.from('account_flags').insert(toInsert);
  } catch {
    // best-effort — never block login
  }
}

/** Does the user currently have an open HOLD? Fails OPEN (never lock out on error). */
export async function hasActiveHold(userId: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('account_flags')
      .select('id')
      .eq('user_id', userId)
      .eq('severity', 'block')
      .is('resolved_at', null)
      .limit(1);
    return Boolean(data && data.length > 0);
  } catch {
    return false;
  }
}

/**
 * Resolve the user's open holds. A SELF-clear ("this was me") can only resolve
 * auto-detected holds, NEVER a type='manual' admin ban — otherwise a confirmed
 * fraudster could one-click undo the founder's ban. Admin clears resolve any.
 */
export async function clearActiveHolds(
  userId: string,
  by: 'self' | 'admin',
): Promise<void> {
  try {
    const admin = createAdminClient();
    let query = admin
      .from('account_flags')
      .update({ resolved_at: new Date().toISOString(), resolved_by: by })
      .eq('user_id', userId)
      .eq('severity', 'block')
      .is('resolved_at', null);
    if (by === 'self') query = query.neq('type', 'manual');
    await query;
  } catch {
    // best-effort
  }
}

/**
 * API-route guard: returns a 403 response when the user is HELD, else null. Use
 * to enforce the hold at the data/AI boundary (tutor, exam, grade) — the page
 * layout alone does not protect direct API calls. Fails OPEN (hasActiveHold
 * returns false on a DB error) so a transient blip never blocks a real user.
 */
export async function heldResponse(userId: string): Promise<NextResponse | null> {
  if (await hasActiveHold(userId)) {
    return NextResponse.json(
      { error: 'Your account is paused for review. Resolve the hold on your account to continue.' },
      { status: 403 },
    );
  }
  return null;
}

const DEVICE_COOKIE = 'pep_device';

/**
 * Capture the current device's session from inside a SERVER ACTION (sign-in,
 * funnel signup). Mints + sets the httpOnly device cookie if absent, then records
 * the session and assesses the account. Best-effort — never throws into the
 * caller, so it can never block a sign-in. MUST be called from a Server Action /
 * Route Handler context (it sets a cookie); never from a plain server component.
 */
export async function captureDeviceSession(userId: string | null): Promise<void> {
  if (!userId) return;
  try {
    const jar = cookies();
    let deviceId = jar.get(DEVICE_COOKIE)?.value;
    if (!deviceId) {
      deviceId = randomUUID();
      jar.set(DEVICE_COOKIE, deviceId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
      });
    }
    const h = headers();
    const { country, region } = geoFromHeaders(h);
    await recordLoginSession({
      userId,
      deviceId,
      ip: clientIp(h),
      country,
      region,
      userAgent: h.get('user-agent'),
    });
  } catch {
    // best-effort
  }
}
