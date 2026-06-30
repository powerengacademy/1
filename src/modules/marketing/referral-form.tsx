'use client';

import * as React from 'react';
import { Button, Callout, Input } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';
import { createReferralEntry } from './actions';
import { absoluteUrl } from './seo';
import type { ActionResult } from './validation';

/** Shown when the action itself rejects (dropped network / server unreachable). */
const NETWORK_FAILURE: ActionResult<{ code: string }> = {
  ok: false,
  message: "We couldn't reach the server. Check your connection and try again.",
};

/**
 * Referral entry form (client). Submits to `createReferralEntry`, then shows the
 * minted code + a shareable link the visitor can copy. Graceful, accessible
 * status messaging; no external clipboard deps.
 */
export interface ReferralFormProps {
  className?: string;
}

export function ReferralForm({ className }: ReferralFormProps) {
  const [pending, setPending] = React.useState(false);
  const [result, setResult] = React.useState<ActionResult<{ code: string }> | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setPending(true);
    setResult(null);
    setCopied(false);
    setCopyFailed(false);
    const formData = new FormData(form);
    formData.set('source', 'referral-page');
    try {
      const res = await createReferralEntry(formData);
      setResult(res);
    } catch (err) {
      // The action rejected outright (dropped network / server unreachable).
      reportError(err, { boundary: 'referral-form' });
      setResult(NETWORK_FAILURE);
    } finally {
      setPending(false);
    }
  }

  const code = result && result.ok ? result.data?.code : undefined;
  const shareUrl = code ? absoluteUrl(`/signup?ref=${code}`) : undefined;

  async function copyLink() {
    if (!shareUrl) return;
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch (err) {
      // Clipboard blocked (permissions / insecure context). Tell the user to
      // copy manually rather than failing silently.
      reportError(err, { boundary: 'referral-form/copy' });
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <div className={className}>
      <form onSubmit={onSubmit} noValidate>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input
              type="email"
              name="email"
              required
              autoComplete="email"
              aria-label="Your email address"
              placeholder="you@example.com"
              error={result && !result.ok ? result.fieldErrors?.email : undefined}
            />
          </div>
          <input
            type="text"
            name="company"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute left-[-9999px] h-px w-px overflow-hidden"
          />
          <Button type="submit" disabled={pending} className="sm:shrink-0">
            {pending ? 'Generating…' : 'Get my referral link'}
          </Button>
        </div>
      </form>

      <p aria-live="polite" role="status" className="mt-2 min-h-5 text-label">
        {result && (
          <span className={result.ok ? 'text-success-text' : 'text-danger'}>{result.message}</span>
        )}
      </p>

      {code && shareUrl && (
        <Callout tone="live" className="mt-4 flex flex-col gap-3">
          <div>
            <p className="font-saira text-micro uppercase tracking-wide text-text-muted">
              Your referral code
            </p>
            <p className="font-mono text-xl font-bold text-text">{code}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-bg px-3 py-2 text-label text-text-secondary">
              {shareUrl}
            </code>
            <Button type="button" variant="ghost" onClick={copyLink} className="sm:shrink-0">
              {copied ? 'Copied!' : 'Copy link'}
            </Button>
          </div>
          <p aria-live="polite" role="status" className="min-h-4 text-label">
            {copyFailed && (
              <span className="text-danger">
                Couldn&apos;t copy automatically — select the link above and copy it manually.
              </span>
            )}
          </p>
        </Callout>
      )}
    </div>
  );
}
