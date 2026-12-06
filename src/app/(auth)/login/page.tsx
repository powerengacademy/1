import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getUser } from '@/modules/auth';
import { LoginForm } from '@/modules/auth/components/login-form';
import { safeNextPath } from '@/lib/safe-next';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string };
}) {
  if (await getUser()) redirect('/academy');
  const next = safeNextPath(searchParams.next) ?? undefined;
  return <LoginForm next={next} hadError={searchParams.error === 'auth_callback'} />;
}
