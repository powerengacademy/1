'use client';

import * as React from 'react';
import { useFormState } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Callout, Input } from '@/components/ui';
import { signInWithMagicLink, signInWithPassword, type ActionState } from '../actions';
import { loginSchema, type LoginInput } from '../schemas';
import { SubmitButton } from './submit-button';
import { AuthProviders } from './auth-providers';

const initial: ActionState = { ok: true };

/**
 * Email + password login with an optional magic-link fallback. Client-side
 * validation via react-hook-form + zod; the server action re-validates and
 * performs the Supabase sign-in.
 */
export function LoginForm({ next, hadError }: { next?: string; hadError?: boolean }) {
  const [state, action] = useFormState(signInWithPassword, initial);
  const [magicState, magicAction] = useFormState(signInWithMagicLink, initial);
  const [showMagic, setShowMagic] = React.useState(false);

  const {
    register,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: 'onBlur' });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-serif text-display-2 font-semibold text-text">Welcome back</h1>
        <p className="text-body text-text-secondary">Sign in — pick up exactly where you left off.</p>
      </header>

      {hadError && (
        <Callout tone="fault" role="alert">
          We could not complete that sign-in link. Please try again.
        </Callout>
      )}
      {!showMagic && state.ok === false && (
        <Callout tone="fault" role="alert">
          {state.error}
        </Callout>
      )}
      {showMagic && magicState.ok && magicState.message && (
        <Callout tone="live" role="status">
          {magicState.message}
        </Callout>
      )}

      <AuthProviders next={next} />

      {showMagic ? (
        <form action={magicAction} className="flex flex-col gap-4" noValidate>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@email.com"
            {...register('email')}
            error={errors.email?.message}
          />
          {magicState.ok === false && (
            <Callout tone="fault" role="alert">
              {magicState.error}
            </Callout>
          )}
          <SubmitButton fullWidth>Send magic link</SubmitButton>
          <button
            type="button"
            onClick={() => setShowMagic(false)}
            className="inline-flex min-h-[44px] items-center justify-center text-[14px] font-medium text-accent underline underline-offset-4"
          >
            Use a password instead
          </button>
        </form>
      ) : (
        <form action={action} className="flex flex-col gap-4" noValidate>
          {next && <input type="hidden" name="next" value={next} />}
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@email.com"
            {...register('email')}
            error={errors.email?.message}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
            error={errors.password?.message}
          />
          <SubmitButton fullWidth>Sign in</SubmitButton>
          {/* The contract printed under the one action (Control Room pattern). */}
          <p className="text-center font-mono text-xs leading-relaxed text-text-muted">
            Your progress is saved to your account — pick up on any device.
          </p>
          <div className="flex flex-col items-center">
            {/* Persistent underline (not hover-only) — these read as static
                captions at rest otherwise, easy to miss on a scan. */}
            <button
              type="button"
              onClick={() => setShowMagic(true)}
              className="inline-flex min-h-[44px] items-center justify-center text-[14px] font-medium text-accent underline underline-offset-4"
            >
              Email me a magic link instead
            </button>
            <Link
              href="/forgot-password"
              className="inline-flex min-h-[44px] items-center justify-center text-[14px] font-medium text-accent underline underline-offset-4"
            >
              Forgot your password?
            </Link>
          </div>
        </form>
      )}

      <p className="text-center text-body text-text-secondary">
        New here?{' '}
        <Link href="/signup" className="font-semibold text-accent underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
