'use client';

import * as React from 'react';
import { useFormState } from 'react-dom';
import { Callout, Input } from '@/components/ui';
import {
  requestPhoneOtp,
  signInWithOAuthProvider,
  verifyPhoneOtp,
  type ActionState,
} from '../actions';
import { SubmitButton } from './submit-button';

const initial: ActionState = { ok: true };

/** Brand marks (lucide carries no brand icons; both are the official simple paths). */
function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.19 7.19 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-[18px] fill-current">
      <path d="M16.72 12.53c.02 2.84 2.49 3.79 2.52 3.8-.02.07-.4 1.35-1.3 2.68-.79 1.15-1.6 2.29-2.89 2.31-1.26.02-1.67-.75-3.12-.75-1.44 0-1.9.73-3.09.77-1.24.05-2.19-1.24-2.98-2.38-1.62-2.34-2.86-6.6-1.2-9.48a4.64 4.64 0 0 1 3.92-2.38c1.22-.02 2.37.82 3.12.82.74 0 2.14-1.01 3.61-.86.62.03 2.35.25 3.46 1.88-.09.06-2.07 1.21-2.05 3.59ZM14.34 5.5c.66-.8 1.1-1.9.98-3-.95.04-2.09.63-2.77 1.42-.61.7-1.14 1.83-1 2.9 1.06.08 2.13-.53 2.79-1.32Z" />
    </svg>
  );
}

const oauthButtonClass =
  'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-1 px-4 text-[14px] font-medium text-text shadow-card transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/40';

/**
 * Third-party + phone sign-in, shared by /login and /signup. Google and Apple
 * post to a server action that redirects to the provider's consent page (the
 * session lands via /auth/callback, exactly like email links). "Continue with
 * phone" expands into the two-step SMS code flow inline.
 */
export function AuthProviders({ next }: { next?: string }) {
  const [showPhone, setShowPhone] = React.useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-2">
        <form action={signInWithOAuthProvider}>
          <input type="hidden" name="provider" value="google" />
          {next && <input type="hidden" name="next" value={next} />}
          <button type="submit" className={oauthButtonClass}>
            <GoogleIcon />
            Continue with Google
          </button>
        </form>
        <form action={signInWithOAuthProvider}>
          <input type="hidden" name="provider" value="apple" />
          {next && <input type="hidden" name="next" value={next} />}
          <button type="submit" className={oauthButtonClass}>
            <AppleIcon />
            Continue with Apple
          </button>
        </form>
      </div>

      {showPhone ? (
        <PhoneOtpForm next={next} onCancel={() => setShowPhone(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setShowPhone(true)}
          className="inline-flex min-h-[44px] items-center justify-center text-[14px] font-medium text-accent underline underline-offset-4"
        >
          Continue with phone instead
        </button>
      )}

      <div aria-hidden className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
          or with email
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

/** Two-step SMS OTP: send the code, then verify it (session starts on verify). */
function PhoneOtpForm({ next, onCancel }: { next?: string; onCancel: () => void }) {
  const [sendState, sendAction] = useFormState(requestPhoneOtp, initial);
  const [verifyState, verifyAction] = useFormState(verifyPhoneOtp, initial);
  const [phone, setPhone] = React.useState('');
  const codeSent = sendState.ok && Boolean(sendState.message);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-surface-1 p-4">
      {!codeSent ? (
        <form action={sendAction} className="flex flex-col gap-3">
          <Input
            label="Phone number"
            type="tel"
            name="phone"
            autoComplete="tel"
            placeholder="+1 403 555 1234"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          {sendState.ok === false && (
            <Callout tone="fault" role="alert">
              {sendState.error}
            </Callout>
          )}
          <SubmitButton fullWidth>Text me a code</SubmitButton>
        </form>
      ) : (
        <form action={verifyAction} className="flex flex-col gap-3">
          <input type="hidden" name="phone" value={phone} />
          {next && <input type="hidden" name="next" value={next} />}
          <Input
            label={`Code sent to ${phone}`}
            type="text"
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="6-digit code"
            maxLength={6}
          />
          {verifyState.ok === false && (
            <Callout tone="fault" role="alert">
              {verifyState.error}
            </Callout>
          )}
          <SubmitButton fullWidth>Verify and sign in</SubmitButton>
        </form>
      )}
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex min-h-[44px] items-center justify-center text-[14px] font-medium text-accent underline underline-offset-4"
      >
        Never mind — use email
      </button>
    </div>
  );
}
