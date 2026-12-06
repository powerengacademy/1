import { randomUUID } from 'node:crypto';
import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { env, isSupabaseConfigured } from '@/lib/env';
import { clientIp } from '@/lib/security/rate-limit';
import { geoFromHeaders, recordLoginSession } from '@/lib/security/account-integrity';
import type { Database } from '@/lib/supabase/database.types';
import { safeNextPath } from '@/lib/safe-next';

/**
 * Supabase auth code exchange. Email confirmation + magic-link + OAuth links land
 * here with a `code`; we exchange it for a session and redirect to `next`.
 *
 * CRITICAL: in a Route Handler, cookies written via the next/headers `cookies()`
 * store are NOT applied to a manually-built NextResponse.redirect(). So we build
 * the redirect response first and write the session cookies directly onto it —
 * otherwise the session is silently dropped and the user is bounced to /login on
 * the very next navigation.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextParam = searchParams.get('next');
  const next = safeNextPath(nextParam) ?? '/academy';

  if (code && isSupabaseConfigured) {
    const response = NextResponse.redirect(`${origin}${next}`);
    const supabase = createServerClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      },
    );
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Account-integrity: record this device's session (best-effort, never blocks).
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          let deviceId = request.cookies.get('pep_device')?.value;
          if (!deviceId) {
            deviceId = randomUUID();
            response.cookies.set('pep_device', deviceId, {
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
              maxAge: 60 * 60 * 24 * 365,
              path: '/',
            });
          }
          const geo = geoFromHeaders(request.headers);
          await recordLoginSession({
            userId: user.id,
            deviceId,
            ip: clientIp(request.headers),
            country: geo.country,
            region: geo.region,
            userAgent: request.headers.get('user-agent'),
          });
        }
      } catch {
        // best-effort
      }
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
