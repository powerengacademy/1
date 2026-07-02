import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/modules/auth/components/reset-password-form';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false, follow: false } };

// The recovery session arrives via /auth/callback; render dynamically (no static cache).
export const dynamic = 'force-dynamic';

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
