'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * Clickwrap consent checkbox shown at every checkout surface. The learner must tick it before
 * the purchase CTA enables; the checkout route ALSO fails closed without `agreedToTerms`, so
 * this is the UI half of a server-enforced agreement (the consent + version is recorded into
 * the Stripe session metadata as durable evidence).
 */
export function TermsConsent({
  checked,
  onChange,
  id = 'terms-consent',
  className,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  id?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-start gap-2.5 text-left text-body-sm text-text-secondary',
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      <span>
        I agree to the{' '}
        <Link
          href="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline underline-offset-2"
        >
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline underline-offset-2"
        >
          Privacy Policy
        </Link>
        .
      </span>
    </label>
  );
}
