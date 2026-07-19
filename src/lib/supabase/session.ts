/**
 * @module lib/supabase/session
 * Local, network-free decode of the Supabase auth session from cookies.
 *
 * Why this exists: calling the Supabase auth server (getUser/getSession) on the
 * navigation hot path means any transient error — a 429 rate-limit, a network
 * blip — makes @supabase/ssr treat the session as signed-out and CLEAR the auth
 * cookie, logging a valid user out mid-session. Decoding the (already signed) JWT
 * locally has zero network cost, can't be rate-limited, and never rotates or
 * clears the cookie. Security is unchanged: RLS verifies the JWT signature on
 * every DB access server-side, so a forged cookie reads nothing — this only
 * decides "show the app vs. /login".
 *
 * Edge-safe: uses atob/TextDecoder (no Node Buffer), so it runs in middleware.
 */

export interface DecodedSession {
  userId: string;
  email: string | null;
  /** Access-token expiry in ms since epoch (0 if absent). */
  expiresAt: number;
  accessToken: string;
}

export interface CookieLike {
  name: string;
  value: string;
}

function b64ToUtf8(b64: string): string {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm.padEnd(Math.ceil(norm.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Decode the Supabase session JSON from the (possibly chunked) auth-token cookie. */
export function decodeSupabaseSession(cookies: CookieLike[]): DecodedSession | null {
  // Supabase chunks the session across sb-<ref>-auth-token[.0/.1...]. Exclude the
  // PKCE code-verifier cookie, which also contains "-auth-token".
  const parts = cookies
    .filter((c) => c.name.includes('-auth-token') && !c.name.includes('code-verifier'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  if (parts.length === 0) return null;

  let raw = parts.map((p) => p.value).join('');
  if (!raw) return null;
  if (raw.startsWith('base64-')) {
    try {
      raw = b64ToUtf8(raw.slice(7));
    } catch {
      return null;
    }
  }

  let session: { access_token?: string } | null;
  try {
    session = JSON.parse(raw) as { access_token?: string };
  } catch {
    return null;
  }
  const accessToken = session?.access_token;
  if (!accessToken) return null;

  const payloadSeg = accessToken.split('.')[1];
  if (!payloadSeg) return null;
  let claims: { sub?: string; email?: string; exp?: number };
  try {
    claims = JSON.parse(b64ToUtf8(payloadSeg)) as { sub?: string; email?: string; exp?: number };
  } catch {
    return null;
  }
  if (!claims.sub) return null;

  return {
    userId: claims.sub,
    email: claims.email ?? null,
    expiresAt: typeof claims.exp === 'number' ? claims.exp * 1000 : 0,
    accessToken,
  };
}

/** True when the decoded session's access token is expired (with a small skew). */
export function isExpired(session: DecodedSession, now: number, skewMs = 0): boolean {
  if (!session.expiresAt) return false;
  return session.expiresAt - skewMs <= now;
}

/** Document navigations refresh proactively when <60s of access-token life remains. */
export const REFRESH_SKEW_MS = 60_000;
/**
 * Non-document requests (client-side <Link> RSC fetches, server actions) refresh
 * only once the token is genuinely (near-)expired. A small skew ahead of expiry
 * absorbs client/server clock drift so the rescue fires just before the DB would
 * reject the JWT.
 */
export const RESCUE_SKEW_MS = 10_000;

/**
 * Whether middleware should attempt a token refresh on THIS request.
 *
 * The mid-session bug this decides: the access token expires ~hourly, and a data
 * read/write under an EXPIRED JWT is rejected by RLS outright (it does NOT fall
 * back to anon). If we only refreshed on full document loads, a long study session
 * that navigates via <Link> (RSC fetches) and saves via server actions sailed past
 * expiry — every read returned null ("choose your class") and every save was lost —
 * until a hard reload. So:
 *  - Document navigation: refresh proactively within REFRESH_SKEW (the cheap moment).
 *  - Otherwise: refresh ONLY once actually (near-)expired, so the rescue window is
 *    ~RESCUE_SKEW/hour instead of every request (avoids refresh-token churn).
 * Comfortably-fresh tokens never refresh.
 */
export function shouldAttemptRefresh(
  session: DecodedSession,
  isDocument: boolean,
  now: number,
): boolean {
  if (!isExpired(session, now, REFRESH_SKEW_MS)) return false;
  if (isDocument) return true;
  return isExpired(session, now, RESCUE_SKEW_MS);
}
