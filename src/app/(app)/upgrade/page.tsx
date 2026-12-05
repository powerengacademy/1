import type { Metadata } from 'next';
import Link from 'next/link';
import { Nameplate } from '@/components/ui';
import type { ReactNode } from 'react';
import { getProfile } from '@/modules/auth';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import {
  BANK_UPGRADE_CREDIT,
  PAPER_CODES,
  PAPER_META,
  PAPERS_BY_CLASS,
  PAPER_TO_CLASS,
  PRICE_KEYS,
  PRICES_CAD,
  type PaperCode,
} from '@/contracts';
import {
  CLASS_PASS_LEVELS,
  type ClassPassLevel,
  classPassPrice,
  classPassPriceKey,
  paperPassPrice,
  paperPassPriceKey,
  seasonMonthlyEquivalent,
} from '@/modules/payments/pricing';
import { CheckoutWithPromo } from '@/modules/payments/components/checkout-with-promo';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Get the Question Bank',
  robots: { index: false, follow: false },
};

// Per-user (reads profile + subscription) — never prerender.
export const dynamic = 'force-dynamic';

/**
 * In-app upgrade (where every paywall lock points). Bank first, Academy second
 * (docs/BUSINESS_PLAN.md): the Question Bank for the paper they're on, monthly or
 * Exam Season, then the Academy (Paper / Class Pass) for anyone who needs teaching,
 * with the bank credit explained. A learner who already has the bank sees the free
 * paper switch instead of a second bank purchase.
 */
export default async function UpgradePage({
  searchParams,
}: {
  searchParams?: { paper?: string };
}) {
  const profile = await getProfile();
  const user = await getCachedUser();
  const supabase = createClient();

  const requested: PaperCode | null =
    searchParams?.paper && (PAPER_CODES as readonly string[]).includes(searchParams.paper)
      ? (searchParams.paper as PaperCode)
      : null;

  let paperCode: PaperCode | null = requested;
  if (!paperCode && profile?.targetPaper) {
    const { data } = await supabase.from('papers').select('code').eq('id', profile.targetPaper).maybeSingle();
    const code = (data as { code: string } | null)?.code;
    if (code && (PAPER_CODES as readonly string[]).includes(code)) paperCode = code as PaperCode;
  }

  const cls = paperCode ? PAPER_TO_CLASS[paperCode] : (profile?.targetClass ?? null);
  const numCls: ClassPassLevel | null =
    cls && (CLASS_PASS_LEVELS as readonly string[]).includes(cls) ? (cls as ClassPassLevel) : null;
  const classPapers = numCls ? (PAPERS_BY_CLASS[numCls] ?? null) : null;
  if (!paperCode && classPapers?.[0]) paperCode = classPapers[0];

  // Already on the bank? Then the bank section offers the free switch, not a second sub.
  let bankPaper: PaperCode | null = null;
  let hasBank = false;
  if (user) {
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('paper_id')
      .eq('user_id', user.id)
      .eq('tier', 'practice')
      .in('status', ['active', 'trialing', 'past_due'])
      .maybeSingle();
    if (sub) {
      hasBank = true;
      const pid = (sub as { paper_id: string | null }).paper_id;
      if (pid) {
        const { data } = await supabase.from('papers').select('code').eq('id', pid).maybeSingle();
        const code = (data as { code: string } | null)?.code;
        if (code && (PAPER_CODES as readonly string[]).includes(code)) bankPaper = code as PaperCode;
      }
    }
  }

  const paperKey = numCls ? paperPassPriceKey(numCls) : null;
  const classKey = numCls ? classPassPriceKey(numCls) : null;
  const paperAmt = numCls ? paperPassPrice(numCls) : null;
  const classAmt = numCls ? classPassPrice(numCls) : null;
  const allPapers = PAPER_CODES;

  return (
    <div className="flex max-w-5xl flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="font-serif text-[32px] font-bold leading-[1.05] text-text sm:text-[40px]">
          {hasBank ? 'Your bank, and what comes next' : paperCode ? `Get the ${paperCode} bank` : 'Get the Question Bank'}
        </h1>
        <p className="max-w-[62ch] text-[16px] leading-relaxed text-text-secondary">
          The Question Bank is every verified question for one paper, timed mocks, and a readiness
          number that trusts first-time answers over repeats. If questions alone aren&apos;t closing the gap,
          the Academy adds guided lessons and a tutor.
        </p>
      </div>

      {/* Paper chips: which paper we're pricing. */}
      <div className="flex flex-col gap-2">
        <span className="text-[14px] font-semibold text-text-secondary">Paper</span>
        <div className="flex flex-wrap gap-2">
          {allPapers.map((code) => (
            <Link
              key={code}
              href={`/upgrade?paper=${code}`}
              aria-current={code === paperCode ? 'true' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-md border px-3 font-mono text-[14px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent',
                code === paperCode
                  ? 'border-accent bg-accent-soft font-semibold text-text'
                  : 'border-border bg-surface-1 text-text-secondary hover:border-accent',
              )}
            >
              {code}
            </Link>
          ))}
        </div>
      </div>

      {/* 1. The Question Bank. */}
      <section aria-labelledby="bank-heading" className="flex flex-col gap-4">
        <h2 id="bank-heading" className="font-serif text-[26px] font-bold text-text">
          Question Bank
        </h2>
        {hasBank ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface-1 p-6">
            <p className="flex flex-wrap items-center gap-2 text-[16px] text-text">
              You have the bank on {bankPaper ? <Nameplate size="sm">{bankPaper}</Nameplate> : 'your paper'}.
            </p>
            {paperCode && bankPaper && paperCode !== bankPaper ? (
              <Link
                href="/subscribe"
                className="inline-flex h-12 items-center rounded-btn bg-hivis px-5 text-[15px] font-semibold text-text hover:bg-hivis-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent"
              >
                Switch to {paperCode} for free
              </Link>
            ) : (
              <Link href="/subscribe" className="text-[15px] font-medium text-accent underline underline-offset-4">
                Switch papers, free
              </Link>
            )}
          </div>
        ) : paperCode ? (
          <div className="grid items-stretch gap-5 md:grid-cols-2">
            <BankOption
              title="Monthly"
              price={`$${PRICES_CAD.PRACTICE_MONTHLY}`}
              unit="/mo"
              note="Cancel from your account. Switch papers free."
              hot
            >
              <CheckoutWithPromo
                priceKey={PRICE_KEYS.PRACTICE_MONTHLY}
                paperCode={paperCode}
                basePrice={PRICES_CAD.PRACTICE_MONTHLY}
                label={`Get the ${paperCode} bank, monthly`}
                highlighted
              />
            </BankOption>
            <BankOption
              title="Exam Season"
              price={`$${PRICES_CAD.PRACTICE_QUARTERLY}`}
              unit="/3 mo"
              note={`About $${Math.round(seasonMonthlyEquivalent())} a month if you use all 3. Same bank.`}
            >
              <CheckoutWithPromo
                priceKey={PRICE_KEYS.PRACTICE_QUARTERLY}
                paperCode={paperCode}
                basePrice={PRICES_CAD.PRACTICE_QUARTERLY}
                label={`Get ${paperCode} Exam Season`}
              />
            </BankOption>
          </div>
        ) : (
          <Link href="/subscribe" className="text-[15px] font-medium text-accent underline underline-offset-4">
            Choose your paper
          </Link>
        )}
      </section>

      {/* 2. The Academy. */}
      <section aria-labelledby="academy-heading" className="flex flex-col gap-4 border-t border-border pt-8">
        <div className="flex flex-col gap-2">
          <h2 id="academy-heading" className="font-serif text-[26px] font-bold text-text">
            Want lessons too? The Academy
          </h2>
          <p className="max-w-[62ch] text-[15px] leading-relaxed text-text-secondary">
            Guided lessons for your paper, a tutor on the objectives you keep missing, and the full
            bank. One payment, access until you pass. Up to ${BANK_UPGRADE_CREDIT.CAP_CAD} of your last{' '}
            {BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of bank payments comes off automatically at checkout,
            and your bank subscription stops at the end of its period.
          </p>
        </div>
        {numCls && (paperKey || classKey) ? (
          <div className="grid items-stretch gap-5 md:grid-cols-2">
            {paperKey && paperCode && paperAmt && (
              <BankOption title={`Academy: ${paperCode}`} price={`$${paperAmt}`} note={PAPER_META[paperCode].subject}>
                <CheckoutWithPromo
                  priceKey={paperKey}
                  paperCode={paperCode}
                  basePrice={paperAmt}
                  label={`Get the ${paperCode} Academy`}
                />
              </BankOption>
            )}
            {classKey && classAmt && (
              <BankOption
                title={`Academy: all of ${numCls} class`}
                price={`$${classAmt.toLocaleString('en-CA')}`}
                note={`Every paper: ${(classPapers ?? []).join(', ')}`}
              >
                <CheckoutWithPromo
                  priceKey={classKey}
                  basePrice={classAmt}
                  label={`Get all of ${numCls} class`}
                />
              </BankOption>
            )}
          </div>
        ) : (
          <p className="text-[15px] text-text-secondary">
            The Academy covers 4th and 3rd class today.{' '}
            <Link href="/courses" className="text-accent underline underline-offset-4">
              See the classes
            </Link>
          </p>
        )}
      </section>

      <p className="text-[14px] text-text-muted">
        <Link href="/learn" className="text-accent underline underline-offset-2">
          Keep studying free
        </Link>
        . Your free check and first lesson stay open. All prices CAD.
      </p>
    </div>
  );
}

function BankOption({
  title,
  price,
  unit,
  note,
  hot,
  children,
}: {
  title: string;
  price: string;
  unit?: string;
  note: string;
  hot?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative flex flex-col gap-3 overflow-hidden rounded-lg border bg-surface-1 p-6',
        hot ? 'border-iron' : 'border-border',
      )}
    >
      {hot && <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-hivis" />}
      <h3 className="font-serif text-[22px] font-bold text-text">{title}</h3>
      <p className="flex items-baseline gap-1 font-mono font-bold tabular-nums text-text">
        <span className="text-[32px] leading-none">{price}</span>
        {unit && <span className="text-[15px] text-text-secondary">{unit}</span>}
      </p>
      <p className="text-[14px] text-text-secondary">{note}</p>
      <div className="mt-auto pt-2">{children}</div>
    </div>
  );
}
