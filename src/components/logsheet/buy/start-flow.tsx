'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import { PRICE_KEYS, PRICES_CAD, TERMS_VERSION, type ClassLevel, type PaperCode } from '@/contracts';
import { seasonMonthlyEquivalent } from '@/modules/payments/pricing';
import { createBuyerAccount } from '@/modules/bank/buy';
import { cn } from '@/lib/utils';

export interface StartPaper {
  code: PaperCode;
  classLevel: ClassLevel;
  subject: string;
  questions: number | null;
}

type Plan = 'monthly' | 'season';
type Stage = 'idle' | 'account' | 'checkout';

const n = (x: number) => x.toLocaleString('en-CA');

/**
 * The buy path, one screen: paper → plan → account → Stripe. One button.
 * Errors stay in place with the choices kept; an existing email gets a login link
 * that comes straight back here.
 */
export function StartFlow({
  papers,
  initialPaper,
  initialPlan,
  signedIn,
  cancelled,
}: {
  papers: StartPaper[];
  initialPaper: PaperCode | null;
  initialPlan: Plan;
  signedIn: boolean;
  cancelled: boolean;
}) {
  const [paper, setPaper] = React.useState<PaperCode | null>(initialPaper);
  const [plan, setPlan] = React.useState<Plan>(initialPlan);
  const [stage, setStage] = React.useState<Stage>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = React.useState(false);
  const [showPw, setShowPw] = React.useState(false);

  const price = plan === 'season' ? PRICES_CAD.PRACTICE_QUARTERLY : PRICES_CAD.PRACTICE_MONTHLY;
  const chosen = papers.find((p) => p.code === paper) ?? null;
  const back = `/start?paper=${paper ?? ''}&plan=${plan}`;
  const busy = stage !== 'idle';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setNeedsLogin(false);
    if (!paper) {
      setError('Pick the paper you are writing.');
      return;
    }
    const fd = new FormData(e.currentTarget);
    if (fd.get('terms') !== 'on') {
      setError('Please agree to the Terms to continue.');
      return;
    }
    fd.set('paperCode', paper);
    try {
      fd.set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      // optional
    }
    if (!signedIn) {
      setStage('account');
      const r = await createBuyerAccount({ ok: true }, fd);
      if (!r.ok) {
        setStage('idle');
        setError(r.error ?? 'Something went wrong. Try again.');
        setNeedsLogin(Boolean(r.login));
        return;
      }
    }
    setStage('checkout');
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          priceKey: plan === 'season' ? PRICE_KEYS.PRACTICE_QUARTERLY : PRICE_KEYS.PRACTICE_MONTHLY,
          paperCode: paper,
          agreedToTerms: true,
          termsVersion: TERMS_VERSION,
          returnTo: 'start',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? 'Could not open checkout.');
      window.location.assign(json.url);
    } catch (err) {
      setStage('idle');
      setError(
        err instanceof Error && err.message
          ? `${err.message} Your account is saved, so you can try again right away.`
          : 'Could not open checkout. Try again.',
      );
    }
  }

  const byClass = (cls: ClassLevel) => papers.filter((p) => p.classLevel === cls);

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-[1100px] px-5 pb-20 pt-8 lg:pt-12">
      <p className="plate text-ls-graphite">Question bank</p>
      <h1 className="w-cond mt-3 text-[44px] font-extrabold uppercase leading-[0.9] sm:text-[64px]">
        Pick your paper. <span className="mark">Start practising.</span>
      </h1>
      {cancelled && (
        <p role="status" className="mt-6 border border-ls-ink bg-ls-paper px-4 py-3 text-[15px]">
          Checkout was cancelled. Nothing was charged. Your choices are still here.
        </p>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <div className="flex flex-col gap-10">
          {/* 1. PAPER */}
          <fieldset>
            <legend className="plate border-b-2 border-ls-ink pb-3 w-full">
              <span className="readout mr-2 text-ls-graphite">01</span>The paper you&apos;re writing
            </legend>
            {(['4th', '3rd'] as ClassLevel[]).map((cls) => (
              <div key={cls} className="mt-5">
                <p className="plate text-ls-graphite">{cls} Class</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {byClass(cls).map((p) => {
                    const on = paper === p.code;
                    return (
                      <label
                        key={p.code}
                        className={cn(
                          'relative flex min-h-[104px] cursor-pointer flex-col border bg-ls-paper p-4 transition-colors',
                          on ? 'border-ls-ink shadow-[inset_0_0_0_1px_rgb(var(--ls-ink))]' : 'border-ls-rule hover:border-ls-ink',
                        )}
                      >
                        <input
                          type="radio"
                          name="paper"
                          value={p.code}
                          checked={on}
                          onChange={() => {
                            setPaper(p.code);
                            setError(null);
                          }}
                          className="sr-only"
                        />
                        <span className={cn('w-wide text-[22px] font-bold leading-none', on && 'mark')}>{p.code}</span>
                        <span className="mt-2 text-[14px] leading-snug">{p.subject}</span>
                        {p.questions != null && (
                          <span className="readout mt-auto pt-2 text-[12px] text-ls-graphite">{n(p.questions)} questions</span>
                        )}
                        {on && <Check aria-hidden className="absolute right-3 top-3 h-4 w-4" />}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="mt-3 text-[14px] text-ls-graphite">Writing a different paper later? Switch any time, free.</p>
          </fieldset>

          {/* 2. PLAN */}
          <fieldset>
            <legend className="plate border-b-2 border-ls-ink pb-3 w-full">
              <span className="readout mr-2 text-ls-graphite">02</span>How you pay
            </legend>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['monthly', `$${PRICES_CAD.PRACTICE_MONTHLY}`, 'a month', 'Cancel any time.'],
                  [
                    'season',
                    `$${PRICES_CAD.PRACTICE_QUARTERLY}`,
                    'for 3 months',
                    `$${seasonMonthlyEquivalent()}/mo. Best if you write within 3 months.`,
                  ],
                ] as const
              ).map(([key, big, per, note]) => {
                const on = plan === key;
                return (
                  <label
                    key={key}
                    className={cn(
                      'relative flex cursor-pointer flex-col border bg-ls-paper p-4',
                      on ? 'border-ls-ink shadow-[inset_0_0_0_1px_rgb(var(--ls-ink))]' : 'border-ls-rule hover:border-ls-ink',
                    )}
                  >
                    <input type="radio" name="plan" value={key} checked={on} onChange={() => setPlan(key)} className="sr-only" />
                    <span className="plate text-ls-graphite">{key === 'season' ? 'Exam season' : 'Monthly'}</span>
                    <span className="mt-2 flex items-baseline gap-2">
                      <span className="w-cond text-[40px] font-extrabold leading-none">{big}</span>
                      <span className="text-[15px] text-ls-graphite">{per}</span>
                    </span>
                    <span className="mt-1 text-[14px] text-ls-graphite">{note}</span>
                    {on && <Check aria-hidden className="absolute right-3 top-3 h-4 w-4" />}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 3. ACCOUNT */}
          <fieldset>
            <legend className="plate border-b-2 border-ls-ink pb-3 w-full">
              <span className="readout mr-2 text-ls-graphite">03</span>
              {signedIn ? 'Confirm' : 'Your account'}
            </legend>
            {!signedIn && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-medium">Email</span>
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="h-12 border border-ls-ink/60 bg-ls-paper px-3 text-[16px] focus:border-ls-ink"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-medium">Password</span>
                  <span className="relative">
                    <input
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className="h-12 w-full border border-ls-ink/60 bg-ls-paper px-3 pr-12 text-[16px] focus:border-ls-ink"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ls-graphite hover:text-ls-ink"
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                    >
                      {showPw ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
                    </button>
                  </span>
                  <span className="text-[12px] text-ls-graphite">At least 8 characters.</span>
                </label>
                {/* Honeypot: hidden from people and assistive tech. */}
                <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              </div>
            )}
            <label className="mt-5 flex items-start gap-3 text-[15px] leading-snug">
              <input type="checkbox" name="terms" required className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--ls-ink))]" />
              <span>
                I agree to the{' '}
                <Link href="/terms" target="_blank" className="underline underline-offset-2">
                  Terms
                </Link>{' '}
                and{' '}
                <Link href="/privacy" target="_blank" className="underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {!signedIn && (
              <p className="mt-4 text-[14px] text-ls-graphite">
                Already have an account?{' '}
                <Link href={`/login?next=${encodeURIComponent(back)}`} className="font-semibold text-ls-ink underline underline-offset-2">
                  Log in
                </Link>
              </p>
            )}
          </fieldset>
        </div>

        {/* SUMMARY + THE ONE BUTTON */}
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="border-2 border-ls-ink bg-ls-paper p-6">
            <p className="plate text-ls-graphite">You get</p>
            <p className="w-semi mt-3 text-[22px] font-bold leading-tight">
              {chosen ? `Paper ${chosen.code}: ${chosen.subject}` : 'Every question for your paper'}
            </p>
            <ul className="mt-4 flex flex-col gap-2 text-[15px]">
              <li>{chosen?.questions != null ? `${n(chosen.questions)} questions, every answer explained` : 'Every answer explained'}</li>
              <li>A predicted mark you can&apos;t fool</li>
              <li>Daily sets, spaced review, timed mocks</li>
              <li>Switch papers any time, free</li>
            </ul>
            <div className="mt-6 flex items-baseline justify-between border-t border-ls-rule pt-4">
              <span className="text-[15px] text-ls-graphite">{plan === 'season' ? 'Today, for 3 months' : 'Today, then monthly'}</span>
              <span className="readout text-[22px] font-bold">${price}</span>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex h-14 w-full items-center justify-center gap-3 bg-ls-ink text-[17px] font-semibold text-ls-paper shadow-[3px_3px_0_0_rgb(var(--ls-mark))] disabled:opacity-70"
            >
              {stage === 'account'
                ? 'Creating your account…'
                : stage === 'checkout'
                  ? 'Opening secure checkout…'
                  : 'Continue to payment'}
              {!busy && <ArrowRight aria-hidden className="h-5 w-5" />}
            </button>
            {error && (
              <p role="alert" className="mt-4 text-[14px] leading-snug text-ls-pen">
                {error}{' '}
                {needsLogin && (
                  <Link href={`/login?next=${encodeURIComponent(back)}`} className="font-semibold underline">
                    Log in
                  </Link>
                )}
              </p>
            )}
            <p className="mt-4 text-[13px] leading-relaxed text-ls-graphite">
              You&apos;ll pay on Stripe&apos;s secure page. Cancel any time from your account.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
