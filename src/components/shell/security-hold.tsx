'use client';

import { Button } from '@/components/ui';
import { clearOwnHold } from '@/modules/auth/actions';
import { LEGAL } from '@/modules/marketing';

/**
 * Full-screen block shown (in place of the app) when an account is HELD for
 * suspected sharing/abuse (migration 0022). Conservative posture: a real owner
 * self-clears in one click; the appeal path is for repeat or contested cases.
 * The clear is logged (resolved_by='self') so repeat trips can escalate.
 */
export function SecurityHold() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="flex max-w-md flex-col gap-5 rounded-2xl border border-border bg-surface-1 p-8 text-center">
        <h1 className="font-serif text-h3 font-semibold text-text">Your access is paused</h1>
        <p className="text-body text-text-secondary">
          We noticed your account was signed in from an unusual number of devices or locations. To
          protect it, we&apos;ve paused access until you confirm it&apos;s you. It also keeps
          things fair for everyone who pays.
        </p>
        <form action={clearOwnHold}>
          <Button type="submit" fullWidth>
            This was me. Restore access
          </Button>
        </form>
        <p className="text-label text-text-muted">
          Not you, or this keeps happening?{' '}
          <a
            className="text-accent underline"
            href={`mailto:${LEGAL.contactEmail}?subject=Account%20access`}
          >
            Contact support
          </a>
          .
        </p>
      </div>
    </main>
  );
}
