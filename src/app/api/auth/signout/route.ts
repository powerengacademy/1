import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { createAuthClient } from '@/lib/supabase/server';

/**
 * Sign out via POST (used by the account menu form). MUST use the auth client —
 * the only server client that writes cookies — so the Supabase session cookies
 * are actually cleared (the data client's cookie writes are a no-op). Best-effort
 * on the network call; the redirect + cookie clear happen regardless.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (isSupabaseConfigured) {
    try {
      const supabase = createAuthClient();
      await supabase.auth.signOut();
    } catch {
      // A dead/expired session can make the network sign-out throw — ignore it;
      // signOut() has already cleared the local cookies, which is what matters.
    }
  }
  return NextResponse.redirect(new URL('/login', request.url), { status: 303 });
}
