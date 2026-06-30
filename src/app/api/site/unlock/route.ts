import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { sha256Hex, expectedUnlockToken, SITE_UNLOCK_COOKIE } from '@/lib/site-lock';
import { checkRateLimit, clientIp } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Bypass-password unlock for the lockdown wall (0028). Verifies the submitted
 * password against the service-role-only `bypass_password_hash`, and on success
 * sets the signed (HMAC) unlock cookie the middleware checks. Constant-ish:
 * always redirects, never reveals whether a password exists.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const form = await req.formData().catch(() => null);
  const password = String(form?.get('password') ?? '');
  const home = new URL('/', req.url);
  const denied = new URL('/maintenance?e=1', req.url);

  const token = await expectedUnlockToken(); // null when SITE_LOCK_SECRET is unset
  if (!password || !token || !isAdminConfigured()) {
    return NextResponse.redirect(denied, { status: 303 });
  }
  // Throttle by IP (fails closed) so a weak bypass password can't be brute-forced.
  const rl = await checkRateLimit(`siteunlock:${clientIp(req.headers)}`, 10, 300);
  if (!rl.allowed) return NextResponse.redirect(denied, { status: 303 });

  const admin = createAdminClient();
  const { data } = await admin
    .from('site_settings')
    .select('bypass_password_hash')
    .eq('id', true)
    .maybeSingle();
  const stored = (data as { bypass_password_hash: string | null } | null)?.bypass_password_hash ?? null;
  if (!stored) return NextResponse.redirect(denied, { status: 303 });

  const submitted = await sha256Hex(password);
  if (submitted !== stored) return NextResponse.redirect(denied, { status: 303 });

  const res = NextResponse.redirect(home, { status: 303 });
  res.cookies.set(SITE_UNLOCK_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // a week; the lock itself ending is what restores access
  });
  return res;
}
