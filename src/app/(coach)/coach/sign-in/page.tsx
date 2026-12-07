import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/supabase/server';
import { SignIn } from '@/modules/coach-app/screens/sign-in';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function SignInPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  const next = typeof searchParams.next === 'string' && searchParams.next.startsWith('/coach') ? searchParams.next : undefined;
  if (await getCachedUser()) redirect(next ?? '/coach');
  return <SignIn next={next} oauthError={searchParams.error === 'oauth'} />;
}
