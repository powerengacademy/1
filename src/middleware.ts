import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { env, isSupabaseConfigured } from '@/lib/env';
import { decodeSupabaseSession, shouldAttemptRefresh } from '@/lib/supabase/session';
import {
  getSitePublicStatus,
  expectedUnlockToken,
  SITE_UNLOCK_COOKIE,
} from '@/lib/site-lock';
import type { Database } from '@/lib/supabase/database.types';

// Paths that stay reachable while the site is locked down (0028): the lock page +
// unlock endpoint; the admin recovery path (/login -> /admin); /auth (the Supabase
// code-exchange callback, so magic-link / OAuth login still works for recovery); and
// the Stripe webhook (server-to-server — must not be 503'd during a lockdown).
const LOCK_EXEMPT = ['/maintenance', '/api/site', '/login', '/forgot-password', '/reset-password', '/admin', '/auth', '/api/stripe/webhook'];
function isLockExempt(pathname: string): boolean {
  return LOCK_EXEMPT.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Root middleware (module B). Gates protected routes and keeps the auth session
 * fresh — without ever logging a valid user out.
 *
 * ROCK-SOLID SESSION (the rule): the navigation hot path makes ZERO auth-server
 * calls. The session is decoded LOCALLY from the (signed) cookie. We call the
 * auth server ONLY when the access token is within REFRESH_SKEW of expiry, and
 * even then the new cookies are BUFFERED and applied only on a SUCCESSFUL
 * refresh. A transient error (429 rate-limit, network blip) therefore never
 * clears the cookie — the previous root cause of getting logged out mid-session.
 * RLS validates the JWT on every DB access, so local gating is safe.
 */

// NOTE: '/onboarding' is intentionally PUBLIC — the funnel runs ANONYMOUSLY (no
// account), creating the account at the END (peak investment). Every real app
// route stays protected; only the funnel is open to anonymous visitors.
const PROTECTED_PREFIXES = ['/dashboard', '/account', '/tutor', '/practice', '/exam', '/review', '/learn', '/academy', '/curriculum', '/bench', '/plant-floor', '/admin'];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * A refresh failure that is DEFINITIVE (the refresh token is dead), not transient.
 * Only these end the session — a network blip / 429 must never log a user out.
 */
function isPermanentAuthError(error: { code?: string; status?: number } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'refresh_token_already_used' ||
    error.code === 'refresh_token_not_found' ||
    error.code === 'invalid_grant' ||
    error.code === 'session_not_found'
  );
}

/** Expire every Supabase auth-token cookie on BOTH the request (so this render
 * sees logged-out) and the response (so the browser drops the dead cookie). */
function clearAuthCookies(request: NextRequest, response: NextResponse): void {
  for (const c of request.cookies.getAll()) {
    if (c.name.includes('-auth-token') && !c.name.includes('code-verifier')) {
      request.cookies.delete(c.name);
      response.cookies.set(c.name, '', { maxAge: 0, path: '/' });
    }
  }
}

/** Old learner screens → the screen of the same job in /app/<paper> (path inside the paper). */
const OLD_APP_ROUTES: [RegExp, string][] = [
  [/^\/dashboard\/?$/, ''],
  [/^\/bank(\/.*)?$/, '/exams'],
  [/^\/practice(\/.*)?$/, '/exams'],
  [/^\/exam(\/.*)?$/, '/exams'],
  [/^\/learn(\/.*)?$/, '/course'],
  [/^\/review(\/.*)?$/, '/review'],
];

export async function middleware(request: NextRequest): Promise<NextResponse> {
  // The learner app moved from /coach (3A2 only) to /app/<paper> (2026-12-08). Sign-in stays put for now.
  const moved = request.nextUrl.pathname.match(/^\/coach(\/.*)?$/);
  if (moved && !moved[1]?.startsWith('/sign-in')) {
    const url = request.nextUrl.clone();
    url.pathname = `/app/3a2${moved[1] ?? ''}`;
    return NextResponse.redirect(url, 307);
  }
  // The old learner screens moved into the app (spec 2026-12-08 §2); /app opens the
  // learner's own paper and the screen named by ?to=. The query (e.g. ?checkout=) rides along.
  const old = OLD_APP_ROUTES.find(([re]) => re.test(request.nextUrl.pathname));
  if (old) {
    const url = request.nextUrl.clone();
    url.pathname = '/app';
    if (old[1]) url.searchParams.set('to', old[1]);
    return NextResponse.redirect(url, 307);
  }
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;

  const { pathname } = request.nextUrl;

  // Prefetches never do auth/lock work.
  const isPrefetch =
    request.headers.get('next-router-prefetch') === '1' ||
    request.headers.get('purpose') === 'prefetch';

  // --- Emergency lockdown (0028). When the admin takes the site offline, serve
  // the maintenance/lock page to the public. Admins recover via /login -> /admin
  // (exempt); an optional bypass password unlocks the rest. FAILS OPEN on a read
  // error so a transient DB blip can never accidentally take the site down.
  if (!isPrefetch && !isLockExempt(pathname)) {
    const lock = await getSitePublicStatus();
    if (!lock.publicAccess) {
      const expected = await expectedUnlockToken();
      const cookie = request.cookies.get(SITE_UNLOCK_COOKIE)?.value;
      const bypassed = expected !== null && cookie === expected;
      if (!bypassed) {
        return NextResponse.rewrite(new URL('/maintenance', request.url), { status: 503 });
      }
    }
  }

  // API routes authenticate from the cookie + RLS; no auth work here.
  if (pathname.startsWith('/api')) return response;

  if (isPrefetch) return response;

  // Decode the session locally — no network.
  const decoded = decodeSupabaseSession(request.cookies.getAll());
  if (!decoded) {
    // No valid session cookie => anonymous. Gate protected pages.
    if (isProtected(pathname)) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Whether a refresh is warranted on THIS request (pure decision, unit-tested in
  // session.ts): a document navigation refreshes proactively within REFRESH_SKEW;
  // a client-side <Link> RSC fetch or server action refreshes ONLY once the token
  // is actually (near-)expired — the mid-session rescue that stops an expired JWT
  // from silently reading NOTHING ("choose your class") and losing every save.
  const now = Date.now();
  const isDocument = request.headers.get('sec-fetch-dest') === 'document';
  if (!shouldAttemptRefresh(decoded, isDocument, now)) return response;

  // Near/at expiry: attempt a refresh, BUFFERED — apply new cookies only if the
  // refresh actually succeeds, so a transient failure can never clear the session.
  let pending: Parameters<SetAllCookies>[0] = [];
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          pending = cookiesToSet;
        },
      },
    },
  );
  const { data, error } = await supabase.auth.getSession();
  if (!error && data.session && pending.length > 0) {
    // Success: apply the rotated cookies so the browser gets the new tokens.
    pending.forEach(({ name, value }) => request.cookies.set(name, value));
    response = NextResponse.next({ request });
    pending.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    return response;
  }
  if (isPermanentAuthError(error) && isDocument) {
    // The refresh token is irrecoverable (already-used/rotated, revoked, etc.) AND
    // this is a document navigation, where we can cleanly redirect. End the "zombie"
    // session — a cookie that decodes as logged-in but can never be refreshed — by
    // clearing it, so the user re-authenticates instead of being stranded with a
    // dead token where every write fails "JWT expired". Protected pages go to
    // /login; public pages just render as anonymous.
    let target: NextResponse;
    if (isProtected(pathname)) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      target = NextResponse.redirect(loginUrl);
    } else {
      target = NextResponse.next({ request });
    }
    clearAuthCookies(request, target);
    return target;
  }
  // Otherwise leave the existing cookie intact — NEVER clear here. This covers a
  // transient failure (network/429) AND a non-document request whose refresh lost
  // a rotation race (refresh_token_already_used): a concurrent request may have
  // just minted a fresh token, so clearing would log out a live session. A truly
  // dead session is torn down on the next DOCUMENT navigation (above).
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
