import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';
import { safeNextPath } from '@/lib/safe-next';

/**
 * Token-hash email verification (Supabase SSR pattern). Email links — password recovery
 * and signup confirmation — land here with `?token_hash` + `?type`. We verify with
 * verifyOtp, which (unlike exchangeCodeForSession) needs NO PKCE code-verifier cookie, so
 * it works when the link opens in a different browser/context than where it was requested
 * — e.g. a phone's mail-app in-app browser. On success we redirect to `next` with the
 * session cookies written onto the redirect response (same cookie discipline as the OAuth
 * callback). Email templates point here: /auth/confirm?token_hash=..&type=recovery&next=..
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const nextParam = searchParams.get('next');
  const next = safeNextPath(nextParam) ?? '/academy';

  if (tokenHash && type && isSupabaseConfigured) {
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
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return response;
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
