'use client';

import { useFormState } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Callout, Card, Eyebrow, Input } from '@/components/ui';
import { updatePassword, type ActionState } from '../actions';
import { resetPasswordSchema, type ResetPasswordInput } from '../schemas';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/**
 * ChangePasswordCard — set a new password from Account settings. Reuses the
 * session-based updatePassword action (it runs as the signed-in user), so a learner
 * can rotate their password any time — e.g. to replace a temporary one they were given.
 * On success updatePassword redirects to /academy.
 */
export function ChangePasswordCard() {
  const [state, action] = useFormState(updatePassword, initial);
  const {
    register,
    formState: { errors },
  } = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema), mode: 'onBlur' });

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Eyebrow>Security</Eyebrow>
        <h2 className="font-serif text-card-h3 font-semibold text-text">Change password</h2>
        <p className="text-body-sm text-text-secondary">
          Set a new password for your account — use this to replace a temporary one.
        </p>
      </div>
      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}
      {/* Full card width — a max-w-sm form left the input/button ragged against
          the header inside the account grid (founder alignment report). */}
      <form action={action} className="flex flex-col gap-4" noValidate>
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          {...register('password')}
          error={errors.password?.message}
        />
        <SubmitButton>Update password</SubmitButton>
      </form>
    </Card>
  );
}
