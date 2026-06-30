import { cache } from 'react';
import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { createClient as createSupabaseJsClient, type User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { env, isSupabaseConfigured } from '@/lib/env';
import type { Database } from './database.types';
import { decodeSupabaseSession } from './session';

/**
 * DATA Supabase client (anon key, RLS-enforced) for reads/writes in Server
 * Components, Route Handlers, and Server Actions.
 *
 * It identifies the caller by their LOCALLY-DECODED access token, attached as a
 * STATIC bearer header. Crucially it holds NO refresh token and does NO session
 * management, so a data read/write can never trigger a token refresh.
 *
 * Why that matters (the bug this prevents): the data path must never rotate the
 * refresh token. The previous ssr data client, when a read ran with a near/just-
 * expired access token, made @supabase/ssr refresh on demand — minting a NEW
 * refresh token that we then dropped (the data path must not write auth cookies).
 * The browser kept replaying the now-consumed token, so every subsequent request
 * failed with `refresh_token_already_used` until the user re-logged in (and the
 * access token, never persisted, stayed stale — "logged out mid-session"). With
 * no refresh token in this client, that class of failure is structurally
 * impossible. Refresh happens in exactly ONE place — middleware, the single
 * cookie writer — which keeps the token fresh across navigation. RLS validates
 * the JWT signature + expiry server-side, so a stale bearer simply reads nothing
 * rather than escalating into a refresh storm.
 */
export function createClient() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    );
  }
  const decoded = decodeSupabaseSession(cookies().getAll());

  return createSupabaseJsClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      // Authenticated callers act under their own JWT (RLS scopes to auth.uid()).
      // Anonymous callers get no Authorization header => the anon role (public
      // reads only). No session is loaded, so no refresh can ever be attempted.
      global: decoded ? { headers: { Authorization: `Bearer ${decoded.accessToken}` } } : {},
    },
  );
}

/**
 * AUTH Supabase client — the ONLY server client permitted to write cookies. Use
 * exclusively for intentional, user-initiated auth operations (sign in / sign up
 * / magic link / sign out / code exchange), never on the data path.
 */
export function createAuthClient() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  const cookieStore = cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Swallowed if called outside a writable context.
          }
        },
      },
    },
  );
}

/**
 * The current user, memoized PER REQUEST with React cache().
 *
 * Decodes the session from the cookie LOCALLY — no network call, so it can never
 * be rate-limited and can never trigger @supabase/ssr to clear the cookie on a
 * transient auth-server error (the root cause of the repeated-login bug).
 *
 * Gating is "is there a valid session cookie" — we deliberately do NOT treat an
 * expired ACCESS token as logged-out: the session lives as long as the refresh
 * token is valid, and the access token is refreshed by middleware. Tying login to
 * access-token expiry would log users out on a normal ~hourly expiry (and on any
 * client/server clock skew). RLS validates the JWT signature on every DB access,
 * so gating on the decoded cookie is safe. Render-path callers MUST use this.
 */
export const getCachedUser = cache(async (): Promise<User | null> => {
  if (!isSupabaseConfigured) return null;
  const decoded = decodeSupabaseSession(cookies().getAll());
  if (!decoded) return null;
  return {
    id: decoded.userId,
    email: decoded.email ?? undefined,
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '',
  } as User;
});
