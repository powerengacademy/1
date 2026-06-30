import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import type { Profile } from '@/contracts';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { rowToProfile } from './mappers';

/**
 * Server-side auth helpers (RLS-enforced via the anon server client). These are
 * the contract module B exposes to other server code: the current user, the
 * current profile, and guards. getUser/getProfile are memoized per request
 * (React cache) so the whole render tree shares ONE auth network call — see the
 * note on getCachedUser; calling auth.getUser() repeatedly trips the auth rate
 * limit and bounces users to /login.
 */

/** The signed-in Supabase user, or null. One memoized auth call per request. */
export const getUser = getCachedUser;

/**
 * Guard for protected server components / actions. Redirects to /login (with a
 * `next` param so the user returns after auth) when there is no session.
 */
export async function requireUser(nextPath?: string): Promise<User> {
  const user = await getUser();
  if (!user) {
    const suffix = nextPath ? `?next=${encodeURIComponent(nextPath)}` : '';
    redirect(`/login${suffix}`);
  }
  return user;
}

/** The current user's profile (domain model), or null. Memoized per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (error || !data) return null;
  return rowToProfile(data);
});

/** The current user's profile, guaranteed (redirects to /login when absent). */
export async function requireProfile(nextPath?: string): Promise<Profile> {
  await requireUser(nextPath);
  const profile = await getProfile();
  if (!profile) {
    // Authenticated but no profile row yet (trigger lag) — send to onboarding.
    redirect('/onboarding');
  }
  return profile;
}
