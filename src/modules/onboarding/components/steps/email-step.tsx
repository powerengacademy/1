'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button, Callout, Input } from '@/components/ui';
import { StepShell } from '../step-shell';
import type { FunnelPlan } from './price-step';

/**
 * Step 7 — ACCOUNT CREATION. Shown after plan selection.
 *
 * Copy adapts based on selected plan:
 *   free → "Create your free account"
 *   bank → "Create your account" (checkout follows)
 *
 * On submit: creates the account and redirects immediately to /learn.
 * A verification email is sent but does NOT gate access — the learner
 * enters the app immediately. (Banner for email verification is handled
 * by the app shell, not here.)
 *
 * Fix 1: renders through StepShell (stepIndex 7) so the same counter + rail
 *        advance; the bespoke "Step 7 of 7" label is gone.
 * Fix 8: live "At least 8 characters" rule on the password, the email input is
 *        autofocused on mount, and a server error is shown against the field it
 *        actually concerns (password / email / a form-level banner) instead of
 *        always under the email field.
 */

interface EmailStepProps {
  plan: FunnelPlan;
  onCreateAccount: (email: string, password: string, consent: boolean) => Promise<boolean>;
  accountPending: boolean;
  accountError?: string;
}

/**
 * Route a single server error string to the field it concerns. Account-collision
 * and validation errors mention "email"/"account"/"log in"; the min-length rule
 * mentions "password"; anything else is a form-level banner (never silently
 * misfiled under the email input).
 */
function attributeServerError(error: string | undefined): {
  emailError?: string;
  passwordError?: string;
  formError?: string;
} {
  if (!error) return {};
  const lower = error.toLowerCase();
  if (lower.includes('password')) return { passwordError: error };
  if (lower.includes('email') || lower.includes('account') || lower.includes('log in')) {
    return { emailError: error };
  }
  return { formError: error };
}

export function EmailStep({
  plan,
  onCreateAccount,
  accountPending,
  accountError,
}: EmailStepProps) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  // CASL: express consent must be opt-IN, never pre-checked (Part 0.10).
  const [consent, setConsent] = React.useState(false);
  // Terms of Service agreement (clickwrap) — REQUIRED to create an account or purchase.
  const [agreedTerms, setAgreedTerms] = React.useState(false);

  const isFree = plan === 'free';

  const sub = isFree
    ? 'Your learning path and diagnostic results will be saved here.'
    : "Next stop is checkout. This is the login you'll use for your bank.";

  const { emailError, passwordError: passwordServerError, formError } =
    attributeServerError(accountError);

  // Fix 8: live min-length rule. Shows as a field error once they start typing a
  // too-short password; a server password error takes precedence.
  const passwordTooShort = password.length > 0 && password.length < 8;
  const passwordError =
    passwordServerError ?? (passwordTooShort ? 'At least 8 characters' : undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 8 || !agreedTerms) return;
    await onCreateAccount(email.trim(), password, consent);
  };

  return (
    <StepShell
      stepIndex={7}
      eyebrow="Your account"
      title={
        <>
          Create your{' '}
          <em className="not-italic text-accent-bright">{isFree ? 'free account' : 'account'}</em>.
        </>
      }
      subtitle={sub}
      // Fix 8: focus the email input (below), not the heading, on mount.
      focusTitleOnMount={false}
      footer={
        <p className="text-center text-label text-on-iron-muted">
          Already have an account?{' '}
          {/* accent-bright, not accent — plain accent fails AA on iron. */}
          <Link
            href="/login"
            className="font-semibold text-accent-bright underline underline-offset-2"
          >
            Sign in &rarr;
          </Link>
        </p>
      }
    >
      {/* The commitment plate — the whole logbook docked as one lit paper object. */}
      <div className="rounded-2xl bg-surface-1 p-5 shadow-lg sm:p-6">
        <p className="border-b border-border pb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
          The logbook · {isFree ? 'free start' : 'question bank'}
        </p>
        <form className="mt-4 flex flex-col gap-4" onSubmit={submit}>
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          error={emailError}
        />
        <Input
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Create a password"
          hint="At least 8 characters"
          error={passwordError}
        />
        <label className="flex items-start gap-2.5 text-[14px] leading-normal text-text-muted">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
          />
          <span>Email me my study schedule and the occasional tip. Unsubscribe any time.</span>
        </label>
        <label className="flex items-start gap-2.5 text-[14px] leading-normal text-text-secondary">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
          />
          <span>
            I agree to the{' '}
            <Link
              href="/terms"
              target="_blank"
              className="font-semibold text-accent underline underline-offset-2"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              href="/privacy"
              target="_blank"
              className="font-semibold text-accent underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        {formError && (
          <Callout tone="fault" role="alert">
            {formError}
          </Callout>
        )}

          <Button
            size="lg"
            fullWidth
            type="submit"
            loading={accountPending}
            disabled={!email.trim() || password.length < 8 || !agreedTerms || accountPending}
          >
            Create account &rarr;
          </Button>
          {/* The contract — true: the flow routes straight to /learn on creation. */}
          <p className="text-center font-mono text-[11px] leading-relaxed tracking-[0.08em] text-text-secondary">
            No verification wall. You go straight in.
          </p>
        </form>
      </div>
    </StepShell>
  );
}
