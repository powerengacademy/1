import { env } from '@/lib/env';

/**
 * @module lib/site-lock
 * Emergency-stop helpers (migration 0028). The admin can take the public site
 * offline instantly; the middleware reads the flag here (cached, FAIL-OPEN) and
 * serves the maintenance/lock page. Edge-runtime safe: uses fetch + Web Crypto
 * only (no node:crypto, no heavy supabase-js in the middleware bundle).
 */

export const SITE_UNLOCK_COOKIE = 'pep_unlock';

export interface SitePublicStatus {
  publicAccess: boolean;
  maintenanceMessage: string | null;
  hasBypass: boolean;
}

const OPEN: SitePublicStatus = { publicAccess: true, maintenanceMessage: null, hasBypass: false };
const TTL_MS = 15_000; // cache the flag so the lock check isn't a DB hit per request.
let cache: { at: number; value: SitePublicStatus } | null = null;

/**
 * The public lock status, via the SECURITY DEFINER `site_public_status` RPC (never
 * exposes the bypass hash). Cached for TTL_MS. FAILS OPEN on any error — a read
 * blip must never accidentally take the whole site offline.
 */
export async function getSitePublicStatus(): Promise<SitePublicStatus> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.value;
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const fallback = cache?.value ?? OPEN;
  if (!url || !key) return fallback;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/site_public_status`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    const rows = (await res.json()) as
      | { public_access: boolean; maintenance_message: string | null; has_bypass: boolean }[]
      | null;
    const row = Array.isArray(rows) ? rows[0] : null;
    const value: SitePublicStatus = row
      ? {
          publicAccess: row.public_access !== false,
          maintenanceMessage: row.maintenance_message ?? null,
          // Only advertise the password wall when its secret is actually configured —
          // otherwise expectedUnlockToken() is null and the form would be unenterable.
          hasBypass: Boolean(row.has_bypass) && Boolean(process.env.SITE_LOCK_SECRET),
        }
      : OPEN;
    cache = { at: now, value };
    return value;
  } catch {
    return fallback;
  }
}

const UNLOCK_MSG = 'site-unlock-v1';

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** sha256 hex (Web Crypto) — used to hash the bypass password. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHex(digest);
}

/**
 * The expected value of the unlock cookie, derived by HMAC from SITE_LOCK_SECRET so
 * it can't be forged. Returns null when SITE_LOCK_SECRET is unset — the password
 * wall is then disabled (admins still recover via /login -> /admin, which are
 * exempt from the lock).
 */
export async function expectedUnlockToken(): Promise<string | null> {
  const secret = process.env.SITE_LOCK_SECRET;
  if (!secret) return null;
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(UNLOCK_MSG));
  return toHex(sig);
}
