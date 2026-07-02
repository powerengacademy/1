'use client';

import * as React from 'react';
import { Button, Input } from '@/components/ui';
import { reportError } from '@/lib/monitoring/report';
import { captureEmail } from './actions';
import type { ActionResult } from './validation';

/** Shown when the action itself rejects (dropped network / server unreachable). */
const NETWORK_FAILURE: ActionResult = {
  ok: false,
  message: "We couldn't reach the server. Check your connection and try again.",
};

/**
 * Email capture form (client). Submits to the `captureEmail` server action and
 * renders an inline, accessible status. Includes a visually-hidden honeypot
 * field. No external form lib needed for two fields — keeps the bundle lean.
 */
export interface EmailCaptureFormProps {
  /** Tags the subscriber's origin (e.g. 'landing-hero', 'footer'). */
  source?: string;
  ctaLabel?: string;
  placeholder?: string;
  className?: string;
  /** Demote the submit from the solid primary when the form is a SECONDARY ask
   *  sharing a screenful with a page's real conversion CTA (cadence law). */
  buttonVariant?: 'primary' | 'ghost';
}

export function EmailCaptureForm({
  source = 'landing',
  ctaLabel = 'Get study tips',
  placeholder = 'you@example.com',
  className,
  buttonVariant = 'primary',
}: EmailCaptureFormProps) {
  const [pending, setPending] = React.useState(false);
  const [result, setResult] = React.useState<ActionResult | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // noValidate form — guard against Enter re-firing the action while in flight.
    if (pending) return;
    const form = e.currentTarget;
    setPending(true);
    setResult(null);
    const formData = new FormData(form);
    formData.set('source', source);
    try {
      const res = await captureEmail(formData);
      setResult(res);
      if (res.ok) form.reset();
    } catch (err) {
      // The action rejected outright (dropped network / server unreachable).
      // Surface a clear failure and report it — never leave the form hung.
      reportError(err, { boundary: 'email-capture-form', source });
      setResult(NETWORK_FAILURE);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={className} noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Input
            type="email"
            name="email"
            required
            autoComplete="email"
            aria-label="Email address"
            placeholder={placeholder}
            error={result && !result.ok ? result.fieldErrors?.email : undefined}
          />
        </div>
        {/* Honeypot — hidden from users + a11y tree, visible to bots. */}
        <input
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute left-[-9999px] h-px w-px overflow-hidden"
        />
        <Button type="submit" variant={buttonVariant} disabled={pending} className="sm:shrink-0">
          {pending ? 'Submitting…' : ctaLabel}
        </Button>
      </div>
      <p aria-live="polite" role="status" className="mt-2 min-h-5 text-label">
        {result && (
          <span className={result.ok ? 'text-success-text' : 'text-danger'}>{result.message}</span>
        )}
      </p>
    </form>
  );
}
