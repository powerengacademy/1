import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getUser } from '@/modules/auth';
import { SignupForm } from '@/modules/auth/components/signup-form';

export const metadata: Metadata = { title: 'Create account', robots: { index: false, follow: false } };

export default async function SignupPage() {
  if (await getUser()) redirect('/academy');
  return <SignupForm />;
}
