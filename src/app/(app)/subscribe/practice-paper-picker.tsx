'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { Button, Nameplate, toast } from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  PAPER_META,
  PAPERS_BY_CLASS,
  PRICE_KEYS,
  PRICES_CAD,
  type PaperCode,
  type ClassLevel,
} from '@/contracts';
import { CheckoutWithPromo } from '@/modules/payments/components/checkout-with-promo';
import { switchPracticePaper } from '@/modules/payments/practice-switch';
import { seasonMonthlyEquivalent } from '@/modules/payments/pricing';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

export type BankCadence = 'monthly' | 'season';

const GROUP_LABEL: Partial<Record<ClassLevel, string>> = {
  '4th': '4th class',
  '3rd': '3rd class',
};
const CLASSES: ClassLevel[] = ['4th', '3rd'];
const ALL_PAPERS = CLASSES.flatMap((cls) => (PAPERS_BY_CLASS[cls] ?? []) as PaperCode[]);
const CADENCES: BankCadence[] = ['monthly', 'season'];

/**
 * Paper (and cadence) picker for the per-paper Question Bank.
 *  - subscribe: pick paper + monthly/Exam Season -> Stripe checkout with
 *    practice_monthly | practice_quarterly and the paperCode (the route fails
 *    closed without one).
 *  - switch: an existing subscriber moves the bank to another paper for free via
 *    the switchPracticePaper server action. No checkout, explicit confirmation.
 */
export function PracticePaperPicker({
  defaultPaper,
  currentPaper = null,
  mode = 'subscribe',
  defaultCadence = 'monthly',
}: {
  defaultPaper: PaperCode | null;
  currentPaper?: PaperCode | null;
  mode?: 'subscribe' | 'switch';
  defaultCadence?: BankCadence;
}) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<PaperCode | null>(defaultPaper);
  const [cadence, setCadence] = React.useState<BankCadence>(defaultCadence);
  const [confirming, setConfirming] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);
  const [switchedTo, setSwitchedTo] = React.useState<PaperCode | null>(null);
  const isSwitch = mode === 'switch';
  const selectable = isSwitch ? ALL_PAPERS.filter((p) => p !== currentPaper) : ALL_PAPERS;
  const papers = useRadioGroupKeys(selectable, selected, (p) => {
    setSelected(p);
    setConfirming(false);
  });
  const cadenceKeys = useRadioGroupKeys(CADENCES, cadence, setCadence);

  async function doSwitch() {
    if (!selected) return;
    setSwitching(true);
    try {
      const res = await switchPracticePaper(selected);
      if (!res.ok) {
        toast.error(res.error ?? 'Could not switch papers right now.');
        return;
      }
      setSwitchedTo(selected);
      router.refresh();
    } catch {
      toast.error('Could not switch papers right now. Please try again.');
    } finally {
      setSwitching(false);
      setConfirming(false);
    }
  }

  if (switchedTo) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-lg border border-success/40 bg-success/5 p-6">
        <p className="text-[18px] font-semibold text-text">
          Done. Your bank is on {switchedTo}, {PAPER_META[switchedTo].subject}.
        </p>
        <p className="text-[15px] text-text-secondary">
          No charge. Your billing date hasn&apos;t changed.
          {currentPaper ? ` Your ${currentPaper} progress is saved.` : ''}
        </p>
        <Button asChild>
          <Link href="/practice">Start practising {switchedTo}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {isSwitch && currentPaper && (
        <p className="flex items-center gap-3 text-[15px] text-text-secondary">
          Your bank is on <Nameplate size="sm">{currentPaper}</Nameplate> {PAPER_META[currentPaper].subject}
        </p>
      )}

      <div role="radiogroup" aria-label="Choose your paper" className="flex flex-col gap-5">
        {CLASSES.map((cls) => {
          const list = ((PAPERS_BY_CLASS[cls] ?? []) as PaperCode[]).filter((p) => selectable.includes(p));
          if (list.length === 0) return null;
          return (
            <div key={cls} className="flex flex-col gap-2">
              <p className="text-[14px] font-semibold text-text-secondary">{GROUP_LABEL[cls]}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {list.map((code) => {
                  const sel = selected === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={sel}
                      tabIndex={papers.tabIndex(code)}
                      onKeyDown={(e) => papers.onKeyDown(e, code)}
                      onClick={() => {
                        setSelected(code);
                        setConfirming(false);
                      }}
                      className={cn(
                        'relative flex min-h-[64px] items-center gap-4 rounded-md border py-3 pl-4 pr-10 text-left transition-colors',
                        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                        sel ? 'border-accent bg-accent-soft' : 'border-border bg-surface-1 hover:border-accent',
                      )}
                    >
                      {sel && (
                        <span className="absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-accent" aria-hidden>
                          <Check className="h-3 w-3 text-text-on-accent" />
                        </span>
                      )}
                      <Nameplate>{code}</Nameplate>
                      <span className="text-[15px] text-text-secondary">{PAPER_META[code].subject}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!isSwitch && (
        <div role="radiogroup" aria-label="How do you want to pay?" className="grid gap-2 sm:grid-cols-2">
          {CADENCES.map((c) => {
            const sel = cadence === c;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={sel}
                tabIndex={cadenceKeys.tabIndex(c)}
                onKeyDown={(e) => cadenceKeys.onKeyDown(e, c)}
                onClick={() => setCadence(c)}
                className={cn(
                  'flex min-h-[64px] flex-col justify-center rounded-md border px-4 py-3 text-left transition-colors',
                  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                  sel ? 'border-accent bg-accent-soft' : 'border-border bg-surface-1 hover:border-accent',
                )}
              >
                <span className="text-[15px] font-semibold text-text">
                  {c === 'monthly' ? 'Monthly' : 'Exam Season'}
                </span>
                <span className="font-mono text-[13px] tabular-nums text-text-secondary">
                  {c === 'monthly'
                    ? `$${PRICES_CAD.PRACTICE_MONTHLY} a month`
                    : `$${PRICES_CAD.PRACTICE_QUARTERLY} per 3 months (about $${Math.round(seasonMonthlyEquivalent())}/mo)`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!selected ? (
        <p className="text-[14px] text-text-muted">
          {isSwitch ? 'Pick the paper you want to move to.' : 'Pick your paper to continue.'}
        </p>
      ) : isSwitch ? (
        <div className="flex flex-col items-start gap-3">
          {!confirming ? (
            <Button size="lg" onClick={() => setConfirming(true)}>
              Switch to {selected}
            </Button>
          ) : (
            <div className="flex w-full flex-col gap-3 rounded-lg border border-border bg-surface-1 p-5">
              <p className="text-[15px] text-text">
                Move your bank from {currentPaper ?? 'your current paper'} to{' '}
                <span className="font-semibold">
                  {selected}, {PAPER_META[selected].subject}
                </span>
                ? It&apos;s free and takes effect now.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button loading={switching} disabled={switching} onClick={doSwitch}>
                  Yes, switch to {selected}
                </Button>
                <Button variant="ghost" disabled={switching} onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[15px] text-text-secondary">
            <span className="font-semibold text-text">
              {selected}, {PAPER_META[selected].subject}
            </span>{' '}
            ·{' '}
            {cadence === 'monthly'
              ? `$${PRICES_CAD.PRACTICE_MONTHLY}/month`
              : `$${PRICES_CAD.PRACTICE_QUARTERLY} per 3 months`}
          </p>
          <CheckoutWithPromo
            key={`${selected}-${cadence}`}
            priceKey={cadence === 'monthly' ? PRICE_KEYS.PRACTICE_MONTHLY : PRICE_KEYS.PRACTICE_QUARTERLY}
            paperCode={selected}
            basePrice={cadence === 'monthly' ? PRICES_CAD.PRACTICE_MONTHLY : PRICES_CAD.PRACTICE_QUARTERLY}
            label={cadence === 'monthly' ? `Get the ${selected} bank, monthly` : `Get the ${selected} bank, Exam Season`}
            highlighted
          />
        </div>
      )}
    </div>
  );
}
