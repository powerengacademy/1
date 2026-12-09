import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/supabase/server';
import { SignIn } from '@/modules/coach-app/screens/sign-in';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

/** ?next= (inside /app) is where to land after; ?mode=create opens on account creation. */
export default async function SignInPage({ searchParams }: { searchParams: { next?: string; error?: string; mode?: string } }) {
  const next = typeof searchParams.next === 'string' && /^\/(app|coach)(\/|\?|$)/.test(searchParams.next) ? searchParams.next : undefined;
  if (await getCachedUser()) redirect(next ?? '/app');
  return <SignIn next={next} oauthError={searchParams.error === 'oauth'} create={searchParams.mode === 'create'} />;
}
