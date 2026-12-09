'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { toast } from '@/components/ui';
import type { PriceKey } from '../pricing';
import { TERMS_VERSION } from '@/contracts';
import { TermsConsent } from './terms-consent';

/**
 * Client CTA that kicks off Stripe Checkout via the server route, then redirects
 * to the returned hosted URL. Corporate -> contact (mailto). Plans with no bound
 * price key (Free, and the one-time passes whose paper/class is chosen in the
 * funnel) -> /onboarding, the anonymous front door. Surfaces a toast on error
 * (e.g. payments not yet configured) so no-key environments degrade gracefully.
 */
export interface CheckoutButtonProps {
  priceKey: PriceKey | null;
  /** Required for a Level Pass. */
  courseId?: string | null;
  label: string;
  highlighted?: boolean;
  contactSales?: boolean;
}

export function CheckoutButton({
  priceKey,
  courseId,
  label,
  highlighted = false,
  contactSales = false,
}: CheckoutButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [agreed, setAgreed] = React.useState(false);

  if (contactSales) {
    return (
      <Button asChild variant="ghost" fullWidth>
        <Link href="mailto:teams@powerengacademy.com?subject=Corporate%20seats">{label}</Link>
      </Button>
    );
  }

  if (!priceKey) {
    return (
      <Button asChild variant={highlighted ? 'primary' : 'ghost'} fullWidth>
        <Link href="/onboarding">{label}</Link>
      </Button>
    );
  }

  async function startCheckout() {
    // The button stays live; without the box ticked it says what's missing (clearer than a greyed button).
    if (!agreed) {
      toast.error('Tick the box to agree to the Terms first.');
      document.getElementById(`terms-${priceKey}`)?.focus();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceKey,
          courseId: courseId ?? undefined,
          agreedToTerms: true,
          termsVersion: TERMS_VERSION,
        }),
      });
      if (res.status === 401) {
        // Anonymous — create an account first, then return to buy.
        window.location.assign('/signup?next=/pricing');
        return;
      }
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? 'Could not start checkout.');
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <TermsConsent checked={agreed} onChange={setAgreed} id={`terms-${priceKey}`} />
      <Button
        variant={highlighted ? 'primary' : 'ghost'}
        fullWidth
        loading={loading}
        disabled={loading}
        onClick={startCheckout}
      >
        {label}
      </Button>
    </div>
  );
}
