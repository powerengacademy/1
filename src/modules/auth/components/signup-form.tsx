'use client';

import { useFormState } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Callout, Input } from '@/components/ui';
import { signUpWithPassword, type ActionState } from '../actions';
import { signupSchema, type SignupInput } from '../schemas';
import { SubmitButton } from './submit-button';
import { AuthProviders } from './auth-providers';

const initial: ActionState = { ok: true };

/** Email + password sign-up. A DB trigger creates the profile row on signup. */
export function SignupForm() {
  const [state, action] = useFormState(signUpWithPassword, initial);
  const {
    register,
    formState: { errors },
  } = useForm<SignupInput>({ resolver: zodResolver(signupSchema), mode: 'onBlur' });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-saira text-2xl font-bold text-text">Create your account</h1>
        <p className="text-body text-text-secondary">Start your path to exam-ready.</p>
      </header>

      {state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}
      {state.ok && state.message && (
        <Callout tone="live" role="status">
          {state.message}
        </Callout>
      )}

      <AuthProviders />

      <form action={action} className="flex flex-col gap-4" noValidate>
        <Input label="Full name" autoComplete="name" {...register('fullName')} error={errors.fullName?.message} />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          {...register('password')}
          error={errors.password?.message}
        />
        <SubmitButton fullWidth>Create account</SubmitButton>
      </form>

      <p className="text-center text-body text-text-secondary">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-accent underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
