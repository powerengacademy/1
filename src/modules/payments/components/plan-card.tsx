import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PricingPlan } from '../pricing';

/**
 * A single pricing plan card (server component). Renders the published price,
 * tagline and feature list (with explicit "not included" rows) from
 * PRICING_PLANS, plus the CTA for that plan's group:
 *  - free     -> the free check (/onboarding)
 *  - bank     -> /subscribe?plan=monthly|season (the paper picker; checkout needs a paper)
 *  - academy  -> /upgrade (the paper/class picker that applies the bank credit)
 *  - teams    -> email
 * The highlighted plan gets the hi-vis CTA and a hi-vis top edge (one per page).
 */
function ctaFor(plan: PricingPlan): string {
  if (plan.contactSales) return 'mailto:teams@powerengacademy.com?subject=Team%20seats';
  switch (plan.group) {
    case 'free':
      return '/onboarding';
    case 'bank':
      return `/subscribe?plan=${plan.interval === 'quarter' ? 'season' : 'monthly'}`;
    case 'academy':
      return '/upgrade';
    default:
      return '/pricing';
  }
}

function priceLabel(plan: PricingPlan): { amount: string; unit: string | null } {
  if (plan.priceCad === null) return { amount: 'Custom', unit: null };
  if (plan.priceCad === 0) return { amount: '$0', unit: null };
  const amount = `${plan.priceFrom ? 'from ' : ''}$${plan.priceCad.toLocaleString('en-CA')}`;
  const unit = plan.interval === 'month' ? '/mo' : plan.interval === 'quarter' ? '/3 mo' : null;
  return { amount, unit };
}

export function PlanCard({ plan, className }: { plan: PricingPlan; className?: string }) {
  const { amount, unit } = priceLabel(plan);
  const hot = plan.highlighted;

  return (
    <article
      className={cn(
        'relative flex h-full flex-col gap-5 overflow-hidden rounded-lg border bg-surface-1 p-6',
        hot ? 'border-iron' : 'border-border',
        className,
      )}
    >
      {hot && <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-hivis" />}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-[24px] font-bold leading-none text-text">{plan.name}</h3>
        {hot && (
          <span className="rounded-xs bg-iron px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-on-iron">
            Most people start here
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <p className="flex items-baseline gap-1 font-mono font-bold tabular-nums text-text">
          <span className="text-[36px] leading-none">{amount}</span>
          {unit && <span className="text-[16px] font-semibold text-text-secondary">{unit}</span>}
        </p>
        <span className="text-[13px] text-text-muted">{plan.priceCaption}</span>
      </div>

      <p className="text-[15px] leading-relaxed text-text-secondary">{plan.tagline}</p>

      <ul className="flex flex-col gap-2.5 border-t border-border pt-4" aria-label={`${plan.name} features`}>
        {plan.features.map((f) => (
          <li
            key={f.text}
            className={cn('flex items-start gap-2 text-[15px]', f.included ? 'text-text-secondary' : 'text-text-muted')}
          >
            {f.included ? (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <X aria-hidden className="mt-0.5 size-4 shrink-0 text-text-muted" />
            )}
            <span className={cn(!f.included && 'line-through decoration-text-muted/50')}>{f.text}</span>
            <span className="sr-only">{f.included ? '(included)' : '(not included)'}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-2">
        <Link
          href={ctaFor(plan)}
          className={cn(
            'inline-flex h-12 w-full items-center justify-center rounded-btn px-5 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
            hot
              ? 'bg-hivis text-text hover:bg-hivis-hover'
              : 'border border-border-strong bg-surface-1 text-text hover:border-iron',
          )}
        >
          {plan.cta}
        </Link>
      </div>
    </article>
  );
}
