'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button, Callout, Input } from '@/components/ui';
import {
  adminConfirmEmail,
  adminDeleteUser,
  adminGrantAllAccessComp,
  adminRevokeAllAccessComp,
  adminSendPasswordReset,
  adminSetUserPassword,
  type AccountActionResult,
} from '../account-actions';

/**
 * Account actions for one user on the admin detail page. Every action reports
 * its outcome in the shared status line; the delete requires retyping the
 * user's email so a stray click can never destroy an account.
 */
export function AccountActionsPanel({
  userId,
  email,
  emailConfirmed,
  hasComp,
  isSelf,
}: {
  userId: string;
  email: string;
  emailConfirmed: boolean;
  hasComp: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [result, setResult] = React.useState<AccountActionResult | null>(null);
  const [password, setPassword] = React.useState('');
  const [confirmEmail, setConfirmEmail] = React.useState('');

  const run = (action: () => Promise<AccountActionResult>, after?: (r: AccountActionResult) => void) => {
    setResult(null);
    startTransition(async () => {
      const r = await action();
      setResult(r);
      after?.(r);
      if (r.ok) router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {result && (
        <Callout tone={result.ok ? 'success' : 'fault'} role="status">
          {result.message}
        </Callout>
      )}

      {/* Set a new password by hand (works even while reset emails are down). */}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => adminSetUserPassword(userId, password),
            (r) => {
              if (r.ok) setPassword('');
            },
          );
        }}
      >
        <label htmlFor="admin-new-password" className="text-label uppercase tracking-label text-text-muted">
          Set a new password
        </label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="admin-new-password"
            type="text"
            autoComplete="off"
            minLength={8}
            required
            placeholder="New password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="max-w-xs flex-1"
          />
          <Button type="submit" variant="ghost" disabled={pending || password.trim().length < 8}>
            Set password
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => adminSendPasswordReset(userId))}
        >
          Send reset email
        </Button>
        {!emailConfirmed && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => adminConfirmEmail(userId))}
          >
            Confirm email manually
          </Button>
        )}
        {hasComp ? (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => adminRevokeAllAccessComp(userId))}
          >
            Revoke comp All-Access
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => adminGrantAllAccessComp(userId))}
          >
            Grant comp All-Access
          </Button>
        )}
      </div>

      {/* Danger zone: delete requires retyping the exact email. */}
      {!isSelf && (
        <form
          className="flex flex-col gap-2 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => adminDeleteUser(userId, confirmEmail),
              (r) => {
                if (r.ok) router.push('/admin/users');
              },
            );
          }}
        >
          <label htmlFor="admin-delete-confirm" className="text-label uppercase tracking-label text-danger">
            Delete this account permanently
          </label>
          <p className="text-body-sm text-text-muted">
            Type <span className="font-mono">{email}</span> to confirm. A paid Stripe subscription
            must also be cancelled in Stripe.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              id="admin-delete-confirm"
              type="email"
              autoComplete="off"
              placeholder="Retype the user's email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              className="max-w-xs flex-1"
            />
            <Button
              type="submit"
              variant="destructive"
              disabled={pending || confirmEmail.trim().toLowerCase() !== email.toLowerCase()}
            >
              Delete account
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
