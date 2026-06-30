'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Callout, Input } from '@/components/ui';
import { updatePassword, type ActionState } from '../actions';
import { resetPasswordSchema, type ResetPasswordInput } from '../schemas';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * Set-a-new-password step. Reached from the reset email — the recovery session is already
 * established by /auth/callback — so the updatePassword action runs as the signed-in user.
 */
export function ResetPasswordForm() {
  const [state, action] = useFormState(updatePassword, initial);
  const {
    register,
    formState: { errors },
  } = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema), mode: 'onBlur' });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-saira text-2xl font-bold text-text">Choose a new password</h1>
        <p className="text-body text-text-secondary">Enter a new password for your account.</p>
      </header>

      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}

      <form action={action} className="flex flex-col gap-4" noValidate>
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          {...register('password')}
          error={errors.password?.message}
        />
        <SubmitButton fullWidth>Update password</SubmitButton>
      </form>

      <p className="text-center text-body text-text-secondary">
        Link expired or didn&apos;t work?{' '}
        <Link
          href="/forgot-password"
          className="font-semibold text-accent underline-offset-4 hover:underline"
        >
          Request a new one
        </Link>
      </p>
    </div>
  );
}
