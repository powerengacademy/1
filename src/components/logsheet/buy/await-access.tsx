'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const EVERY_MS = 2000;
const GIVE_UP_MS = 60_000;

/** Re-checks access (server re-render) until the webhook lands, then the page redirects. */
export function AwaitAccess() {
  const router = useRouter();
  const [slow, setSlow] = React.useState(false);
  React.useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      if (Date.now() - started > GIVE_UP_MS) {
        setSlow(true);
        clearInterval(t);
        return;
      }
      router.refresh();
    }, EVERY_MS);
    return () => clearInterval(t);
  }, [router]);

  return (
    <div className="mx-auto max-w-[640px] px-5 py-20" role="status" aria-live="polite">
      <p className="plate text-ls-graphite">Payment received</p>
      <h1 className="w-semi mt-3 text-[32px] font-bold leading-tight">
        {slow ? 'This is taking longer than usual.' : 'Opening your bank…'}
      </h1>
      <p className="mt-3 text-[17px] text-ls-graphite">
        {slow
          ? "Your payment went through. Access usually arrives within a minute; refresh, or write to us and we'll sort it out right away."
          : 'Stripe is confirming your payment. This takes a few seconds.'}
      </p>
      {slow && (
        <div className="mt-8 flex flex-wrap gap-4">
          <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex h-12 items-center bg-ls-ink px-5 font-semibold text-ls-paper"
          >
            Refresh
          </button>
          <Link href="/bank" className="inline-flex h-12 items-center border-[1.5px] border-ls-ink px-5 font-semibold">
            Try the bank
          </Link>
        </div>
      )}
    </div>
  );
}
