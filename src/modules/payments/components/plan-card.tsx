import { Check, X } from 'lucide-react';
import { Badge, Card, CardDescription, CardTitle } from '@/components/ui';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { PricingPlan } from '../pricing';
import { CheckoutButton } from './checkout-button';
import { CheckoutWithPromo } from './checkout-with-promo';
import { ClassPassCheckout } from './class-pass-checkout';

/**
 * A single pricing plan card (server component; the CTA inside is a client
 * island). Renders the published price, tagline, feature list (with explicit
 * "not included" rows), and the checkout CTA. The highlighted plan gets the
 * feature surface + a "Most popular" badge.
 */
export function PlanCard({ plan }: { plan: PricingPlan }) {
  const price =
    plan.priceCad === null
      ? 'Custom'
      : plan.priceCad === 0
        ? 'Free'
        : `${plan.priceFrom ? 'From ' : ''}$${plan.priceCad}`;

  return (
    // Instrument panel (Direction A): the highlighted plan carries a redline
    // top edge + ring — a raised paper panel, never an amber wash (one heat
    // accent per screen).
    <Card
      as="article"
      variant="default"
      padding="lg"
      className={cn(
        'relative flex h-full flex-col gap-5 overflow-hidden',
        plan.highlighted && 'shadow-lg ring-1 ring-accent',
      )}
    >
      {plan.highlighted && (
        <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent-bright" />
      )}
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{plan.name}</CardTitle>
        {plan.highlighted && <Badge tone="live">Recommended</Badge>}
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-[32px] font-bold leading-none tabular-nums text-text">
            {price}
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
          {plan.priceCaption}
        </span>
      </div>

      <CardDescription>{plan.tagline}</CardDescription>

      <ul className="flex flex-col gap-2.5 border-t border-border pt-4" aria-label={`${plan.name} features`}>
        {plan.features.map((f) => (
          <li
            key={f.text}
            className={cn(
              'flex items-start gap-2 text-body',
              f.included ? 'text-text-secondary' : 'text-text-muted',
            )}
          >
            {f.included ? (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <X aria-hidden className="mt-0.5 size-4 shrink-0 text-text-muted" />
            )}
            <span className={cn(!f.included && 'line-through decoration-text-muted/50')}>
              {f.text}
            </span>
            <span className="sr-only">{f.included ? '(included)' : '(not included)'}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto border-t border-border pt-4">
        {/* Class Pass picks its class inline (price differs per class); subscription
            plans get the promo code input; free / one-time / corporate use the plain button. */}
        {plan.id === 'practice_sub' ? (
          // Per-paper subscription: route to the picker so it's scoped to a chosen paper
          // (anon -> /subscribe redirects through login first).
          <Button asChild fullWidth variant={plan.highlighted ? 'primary' : 'ghost'}>
            <Link href="/subscribe">{plan.cta}</Link>
          </Button>
        ) : plan.id === 'class_pass' ? (
          <ClassPassCheckout highlighted={plan.highlighted} />
        ) : (plan.interval === 'month' || plan.interval === 'year') &&
          !plan.contactSales &&
          plan.priceKey ? (
          <CheckoutWithPromo
            priceKey={plan.priceKey}
            basePrice={plan.priceCad}
            label={plan.cta}
            highlighted={plan.highlighted}
            contactSales={plan.contactSales}
          />
        ) : (
          <CheckoutButton
            priceKey={plan.priceKey}
            label={plan.cta}
            highlighted={plan.highlighted}
            contactSales={plan.contactSales}
          />
        )}
      </div>
    </Card>
  );
}
