'use client';

import * as React from 'react';
import { Button } from '@/components/ui';
import { toast } from '@/components/ui';
import { validatePromoCode, applyDiscount } from '@/lib/promotions';
import { isRecurringPriceKey, type PriceKey } from '../pricing';
import { TERMS_VERSION } from '@/contracts';
import { TermsConsent } from './terms-consent';

export interface CheckoutWithPromoProps {
  priceKey: PriceKey | null;
  courseId?: string | null;
  /** Required for a Paper Pass — which paper (code, e.g. '4A1') the pass covers. */
  paperCode?: string | null;
  basePrice: number | null;
  label: string;
  highlighted?: boolean;
  contactSales?: boolean;
}

export function CheckoutWithPromo({
  priceKey,
  courseId,
  paperCode,
  basePrice,
  label,
  highlighted = false,
  contactSales = false,
}: CheckoutWithPromoProps) {
  const [loading, setLoading] = React.useState(false);
  const [agreed, setAgreed] = React.useState(false);
  const [code, setCode] = React.useState('');
  const [promoState, setPromoState] = React.useState<
    { status: 'valid'; message: string; appliedCode: string } |
    { status: 'invalid' } |
    null
  >(null);

  if (contactSales || !priceKey) {
    // Handled by the parent (PlanCard / CheckoutButton) for free and corporate plans.
    return null;
  }

  function handleCodeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setCode(val);
    if (!val.trim()) {
      setPromoState(null);
      return;
    }
    const promo = validatePromoCode(val.trim());
    if (promo && basePrice !== null) {
      const discounted = applyDiscount(basePrice, promo);
      setPromoState({
        status: 'valid',
        appliedCode: promo.code,
        // "First month" only makes sense for recurring subscriptions; one-time
        // passes/switches have no monthly cadence, so use neutral wording.
        message:
          priceKey !== null && isRecurringPriceKey(priceKey)
            ? `${promo.code} applied. Your first payment: $${discounted}`
            : `${promo.code} applied. Your price: $${discounted}`,
      });
    } else if (val.trim().length >= 4) {
      setPromoState({ status: 'invalid' });
    } else {
      setPromoState(null);
    }
  }

  async function startCheckout() {
    // The button stays live; without the box ticked it says what's missing (clearer than a greyed button).
    if (!agreed) {
      toast.error('Tick the box to agree to the Terms first.');
      document.getElementById(`terms-promo-${priceKey}`)?.focus();
      return;
    }
    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        priceKey,
        courseId: courseId ?? undefined,
        agreedToTerms: true,
        termsVersion: TERMS_VERSION,
      };
      if (paperCode) body.paperCode = paperCode;
      if (promoState?.status === 'valid') {
        body.promoCode = promoState.appliedCode;
      }
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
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
      <TermsConsent checked={agreed} onChange={setAgreed} id={`terms-promo-${priceKey}`} />
      <Button
        variant={highlighted ? 'primary' : 'ghost'}
        fullWidth
        loading={loading}
        disabled={loading}
        onClick={startCheckout}
      >
        {label}
      </Button>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`promo-${priceKey}`} className="text-micro uppercase tracking-wide text-text-muted">
          Have a promo code?
        </label>
        <input
          id={`promo-${priceKey}`}
          type="text"
          value={code}
          onChange={handleCodeChange}
          placeholder="Enter code"
          className="w-full min-h-[44px] rounded-md border border-border bg-surface-1 px-3 py-2 font-mono text-sm uppercase tracking-wide text-text placeholder:normal-case placeholder:tracking-normal placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          maxLength={20}
          autoComplete="off"
          spellCheck={false}
        />
        {promoState?.status === 'valid' && (
          <p className="text-label text-success-text">{promoState.message}</p>
        )}
        {promoState?.status === 'invalid' && (
          <p className="text-label text-danger">That code isn&apos;t valid or has expired.</p>
        )}
      </div>
    </div>
  );
}
