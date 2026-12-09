'use client';

import * as React from 'react';
import { Button, toast } from '@/components/ui';
import { cn } from '@/lib/utils';
import { classPassPrice, classPassPriceKey, type ClassPassLevel } from '../pricing';
import { TERMS_VERSION } from '@/contracts';
import { TermsConsent } from './terms-consent';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

/**
 * Class Pass CTA. The Class Pass is priced per class ($699 4th / $1,499 3rd), so
 * the buyer picks their class here, then we start Stripe checkout for that class.
 * The checkout route resolves the course server-side from the price key — the
 * client never sends a course id. Anonymous buyers are routed to create an
 * account first (the route requires a signed-in user), so the CTA is never a
 * dead end and never shows a raw 401.
 */
const CLASS_OPTIONS: { level: ClassPassLevel; label: string }[] = [
  { level: '4th', label: '4th Class' },
  { level: '3rd', label: '3rd Class' },
];
const CLASS_LEVELS = CLASS_OPTIONS.map((o) => o.level);

export function ClassPassCheckout({ highlighted = false }: { highlighted?: boolean }) {
  const [level, setLevel] = React.useState<ClassPassLevel>('4th');
  const [loading, setLoading] = React.useState(false);
  const [agreed, setAgreed] = React.useState(false);
  // Arrow-key navigation + single tab-stop for the ARIA radiogroup (matches PracticePaperPicker).
  const { onKeyDown, tabIndex } = useRadioGroupKeys(CLASS_LEVELS, level, setLevel);

  async function startCheckout() {
    // The button stays live; without the box ticked it says what's missing (clearer than a greyed button).
    if (!agreed) {
      toast.error('Tick the box to agree to the Terms first.');
      document.getElementById('terms-class-pass')?.focus();
      return;
    }
    const priceKey = classPassPriceKey(level);
    if (!priceKey) return;
    setLoading(true);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceKey, agreedToTerms: true, termsVersion: TERMS_VERSION }),
      });
      if (res.status === 401) {
        // Anonymous — send them to create an account, then return to buy.
        window.location.assign('/signup?next=/pricing');
        return;
      }
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? 'Could not start checkout.');
        return;
      }
      window.location.assign(data.url);
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Choose your class" className="grid grid-cols-2 gap-2">
        {CLASS_OPTIONS.map((opt) => {
          const selected = opt.level === level;
          return (
            <button
              key={opt.level}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={tabIndex(opt.level)}
              onKeyDown={(e) => onKeyDown(e, opt.level)}
              onClick={() => setLevel(opt.level)}
              className={cn(
                'flex min-h-[44px] flex-col justify-center rounded-lg border px-3 py-2 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                selected
                  ? 'border-accent bg-accent/10 text-text'
                  : 'border-border text-text-secondary hover:border-accent/50',
              )}
            >
              <span className="block text-label font-medium">{opt.label}</span>
              <span className="block text-micro text-text-muted">
                ${classPassPrice(opt.level).toLocaleString('en-CA')}
              </span>
            </button>
          );
        })}
      </div>
      <TermsConsent checked={agreed} onChange={setAgreed} id="terms-class-pass" />
      <Button
        variant={highlighted ? 'primary' : 'ghost'}
        fullWidth
        loading={loading}
        disabled={loading}
        onClick={startCheckout}
        className="whitespace-normal text-center"
      >
        Get the {level} class Academy, ${classPassPrice(level).toLocaleString('en-CA')}
      </Button>
    </div>
  );
}
