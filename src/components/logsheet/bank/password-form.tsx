'use client';

import * as React from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { Eye, EyeOff } from 'lucide-react';
import { updatePassword, type ActionState } from '@/modules/auth/actions';

function Save() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-11 shrink-0 border-[1.5px] border-ls-ink px-4 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper disabled:opacity-60"
    >
      {pending ? 'Saving…' : 'Change password'}
    </button>
  );
}

/** New password, one field. Returns to the bank's account page when saved. */
export function PasswordForm() {
  const [state, action] = useFormState<ActionState, FormData>(updatePassword, { ok: true });
  const [show, setShow] = React.useState(false);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="next" value="/bank/account?password=changed" />
      <label className="flex min-w-[240px] flex-1 flex-col gap-1.5">
        <span className="text-[14px] font-medium">New password</span>
        <span className="relative">
          <input
            name="password"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={8}
            required
            className="h-11 w-full border border-ls-ink/60 bg-ls-paper px-3 pr-11 text-[16px]"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ls-graphite hover:text-ls-ink"
          >
            {show ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
          </button>
        </span>
      </label>
      <Save />
      {!state.ok && (
        <p role="alert" className="w-full text-[14px] text-ls-pen">
          {state.error}
        </p>
      )}
    </form>
  );
}
