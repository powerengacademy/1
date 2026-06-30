'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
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
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

const GROUP_LABEL: Partial<Record<ClassLevel, string>> = {
  '4th': '4th Class',
  '3rd': '3rd Class',
};

/**
 * Paper picker for the per-paper Practice subscription. Engineers think in papers, so the
 * subscription is scoped to the exact paper chosen — the checkout carries paperCode, and
 * the webhook sets target_class + target_paper so the bank / simulator / first lesson all
 * resolve to it. Switching papers later is a $49 charge.
 */
export function PracticePaperPicker({
  defaultPaper,
  mode = 'subscribe',
}: {
  defaultPaper: PaperCode | null;
  mode?: 'subscribe' | 'switch';
}) {
  const [selected, setSelected] = React.useState<PaperCode | null>(defaultPaper);
  const classes: ClassLevel[] = ['4th', '3rd'];
  const isSwitch = mode === 'switch';
  const priceKey = isSwitch ? PRICE_KEYS.PRACTICE_PAPER_SWITCH : PRICE_KEYS.PRACTICE_MONTHLY;
  const basePrice = isSwitch ? PRICES_CAD.PRACTICE_PAPER_SWITCH : PRICES_CAD.PRACTICE_MONTHLY;
  const priceText = isSwitch
    ? `$${PRICES_CAD.PRACTICE_PAPER_SWITCH} one-time`
    : `$${PRICES_CAD.PRACTICE_MONTHLY}/mo`;
  const ctaLabel = isSwitch
    ? `Switch to this paper ($${PRICES_CAD.PRACTICE_PAPER_SWITCH})`
    : 'Subscribe — start practising';
  const allPapers = classes.flatMap((cls) => (PAPERS_BY_CLASS[cls] ?? []) as PaperCode[]);
  const { onKeyDown, tabIndex } = useRadioGroupKeys(allPapers, selected, setSelected);

  return (
    <div className="flex flex-col gap-6">
      <div role="radiogroup" aria-label="Choose your paper" className="flex flex-col gap-5">
        {classes.map((cls) => {
          const papers = (PAPERS_BY_CLASS[cls] ?? []) as PaperCode[];
          if (papers.length === 0) return null;
          return (
            <div key={cls} className="flex flex-col gap-2">
              <p className="font-mono text-label uppercase tracking-label text-text-muted">
                {GROUP_LABEL[cls]}
              </p>
              <div className="flex flex-col gap-2">
                {papers.map((code) => {
                  const meta = PAPER_META[code];
                  const sel = selected === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={sel}
                      tabIndex={tabIndex(code)}
                      onKeyDown={(e) => onKeyDown(e, code)}
                      onClick={() => setSelected(code)}
                      className={cn(
                        'relative flex min-h-[64px] items-center gap-4 rounded-xl border py-4 pl-5 pr-10 text-left transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                        sel ? 'border-accent bg-accent-soft' : 'border-border bg-surface-1 hover:border-accent',
                      )}
                    >
                      {sel && (
                        <span
                          className="absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-accent"
                          aria-hidden
                        >
                          <Check className="h-3 w-3 text-white" />
                        </span>
                      )}
                      <span className="shrink-0 font-mono text-h3 font-bold text-text">{code}</span>
                      <span className="text-body text-text-secondary">{meta.subject}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {selected ? (
        <div className="flex flex-col gap-2">
          <p className="text-body text-text-secondary">
            {isSwitch ? 'Switching to' : 'Practising'}{' '}
            <span className="font-semibold text-text">
              {selected} — {PAPER_META[selected].subject}
            </span>{' '}
            · {priceText}
          </p>
          <CheckoutWithPromo
            priceKey={priceKey}
            paperCode={selected}
            basePrice={basePrice}
            label={ctaLabel}
            highlighted
          />
        </div>
      ) : (
        <p className="text-label text-text-muted">Select the paper you want to practise to continue.</p>
      )}
    </div>
  );
}
