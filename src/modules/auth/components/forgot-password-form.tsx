'use client';

import { useFormState } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Callout, Input } from '@/components/ui';
import { requestPasswordReset, type ActionState } from '../actions';
import { forgotPasswordSchema, type ForgotPasswordInput } from '../schemas';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * "Forgot password" — request a reset link. Client validates the email; the server
 * action re-validates, rate-limits, and emails the recovery link (neutral response, so
 * the form never reveals whether an account exists).
 */
export function ForgotPasswordForm() {
  const [state, action] = useFormState(requestPasswordReset, initial);
  const {
    register,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema), mode: 'onBlur' });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-saira text-2xl font-bold text-text">Reset your password</h1>
        <p className="text-body text-text-secondary">
          Enter your email and we&apos;ll send you a link to set a new password.
        </p>
      </header>

      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}
      {state.ok && state.message && (
        <Callout tone="success" role="status">
          {state.message}
        </Callout>
      )}

      <form action={action} className="flex flex-col gap-4" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <SubmitButton fullWidth>Send reset link</SubmitButton>
      </form>

      <p className="text-center text-body text-text-secondary">
        Remembered it?{' '}
        <Link href="/login" className="font-semibold text-accent underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
