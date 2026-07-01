import 'server-only';
import { NextResponse } from 'next/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';

/**
 * @module lib/security/rate-limit (server)
 * A Postgres-backed fixed-window rate limiter (no Redis). Each call increments a
 * (key, window) bucket via the increment_rate_limit RPC and compares against the
 * limit.
 *
 * FAIL-CLOSED when configured (founder decision: abuse prevention wins). If the
 * limiter errors while the service role IS set — DB down, RPC missing, or
 * migration 0020 not applied — the request is DENIED rather than waved through,
 * so brute-force auth, AI-cost abuse, and bank scraping can't ride out an outage.
 * (DEPENDENCY: migration 0020_rate_limit MUST be applied in any environment that
 * has a service role key, or every throttled path will 429.)
 *
 * When the service role is NOT configured (keyless dev/CI) the limiter can't run,
 * so it allows — local dev/tests must work and there's no real abuse surface.
 */

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  /** Epoch ms when the current window resets. */
  resetAt: number;
}

/** Untyped RPC view — the generated Functions type is empty by design (see rag.ts). */
type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const windowMs = windowSeconds * 1000;
  const windowStartMs = Math.floor(Date.now() / windowMs) * windowMs;
  const resetAt = windowStartMs + windowMs;
  // No service role. In PRODUCTION this must never happen (env.server refuses to
  // boot without the key — audit P0-2); if we somehow reach here in prod, FAIL
  // CLOSED rather than silently disable the limiter and wave abuse through. In
  // keyless dev/CI/preview the limiter can't run and there's no abuse surface, so
  // allow — local/dev/test must work.
  if (!isAdminConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      return { allowed: false, count: limit + 1, limit, resetAt };
    }
    return { allowed: true, count: 0, limit, resetAt };
  }
  // Used when the limiter errors while configured: FAIL CLOSED (abuse prevention).
  const denied: RateLimitResult = { allowed: false, count: limit + 1, limit, resetAt };
  try {
    const admin = createAdminClient() as unknown as RpcClient;
    const { data, error } = await admin.rpc('increment_rate_limit', {
      p_key: key,
      p_window_start: new Date(windowStartMs).toISOString(),
    });
    if (error || typeof data !== 'number') {
      return denied;
    }
    return { allowed: data <= limit, count: data, limit, resetAt };
  } catch {
    return denied;
  }
}

/**
 * Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). Accepts
 * any header bag with `.get()` — a fetch `Headers` or Next's `ReadonlyHeaders`.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim();
  return headers.get('x-real-ip') ?? 'unknown';
}

/**
 * Convenience for route handlers: returns a 429 NextResponse when the limit is
 * exceeded, or null to proceed. `bucket` namespaces the limit (e.g. "tutor").
 */
export async function enforceRateLimit(
  bucket: string,
  id: string,
  limit: number,
  windowSeconds: number,
): Promise<NextResponse | null> {
  const result = await checkRateLimit(`${bucket}:${id}`, limit, windowSeconds);
  if (result.allowed) return null;
  const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return NextResponse.json(
    { error: 'Too many requests — please slow down and try again shortly.', retryAfter },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}
