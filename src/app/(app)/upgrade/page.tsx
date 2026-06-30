import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, SectionHeading } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { createClient } from '@/lib/supabase/server';
import { PRICE_KEYS, PRICES_CAD } from '@/contracts';
import {
  CLASS_PASS_LEVELS,
  type ClassPassLevel,
  paperPassPriceKey,
  paperPassPrice,
  classPassPriceKey,
  classPassPrice,
} from '@/modules/payments/pricing';
import { CheckoutWithPromo } from '@/modules/payments/components/checkout-with-promo';

export const metadata: Metadata = {
  title: 'Unlock the full platform',
  robots: { index: false, follow: false },
};

// Per-user (reads profile + resolves the focused paper) — never prerender.
export const dynamic = 'force-dynamic';

interface UpgradePlan {
  key: string;
  name: string;
  price: string;
  blurb: string;
  priceKey: (typeof PRICE_KEYS)[keyof typeof PRICE_KEYS];
  paperCode: string | null;
  basePrice: number;
  label: string;
  highlighted: boolean;
  /** When set, the CTA is a link (e.g. Practice -> the per-paper picker) not a checkout. */
  href?: string;
}

/**
 * In-app upgrade / checkout (the destination every paywall lock points at). Keeps the
 * learner INSIDE the app — no eject to the marketing /pricing — and offers exactly the
 * plans that fit their class: their Paper Pass (the focused paper), the Class Pass, and
 * the Practice subscription, each with a promo field. Checkout success returns to
 * /account; the Stripe webhook grants the entitlement and the locks open.
 */
export default async function UpgradePage() {
  const profile = await getProfile();
  const cls = profile?.targetClass ?? null;

  // Resolve the focused paper's CODE (the Paper Pass needs it or it fails closed).
  let paperCode: string | null = null;
  if (profile?.targetPaper) {
    const supabase = createClient();
    const { data } = await supabase
      .from('papers')
      .select('code')
      .eq('id', profile.targetPaper)
      .maybeSingle();
    paperCode = (data as { code: string } | null)?.code ?? null;
  }

  // The pass pricing helpers only accept numbered classes (not specialty tickets).
  const numCls: ClassPassLevel | null =
    cls && (CLASS_PASS_LEVELS as readonly string[]).includes(cls) ? (cls as ClassPassLevel) : null;
  const paperKey = numCls ? paperPassPriceKey(numCls) : null;
  const classKey = numCls ? classPassPriceKey(numCls) : null;
  const paperAmt = numCls ? paperPassPrice(numCls) : null;
  const classAmt = numCls ? classPassPrice(numCls) : null;

  const plans: UpgradePlan[] = [];
  // Paper Pass only when we know the exact paper (else checkout fails closed).
  if (paperKey && paperCode && paperAmt) {
    plans.push({
      key: 'paper',
      name: `Paper Pass · Paper ${paperCode}`,
      price: `$${paperAmt}`,
      blurb:
        'Own the exact paper you’re writing — every lesson, the full question bank, the exam simulator, and your instructor. Yours until you pass.',
      priceKey: paperKey,
      paperCode,
      basePrice: paperAmt,
      label: 'Get the Paper Pass',
      highlighted: true,
    });
  }
  if (classKey && classAmt) {
    plans.push({
      key: 'class',
      name: `Class Pass · ${cls} Class`,
      price: `$${classAmt.toLocaleString()}`,
      blurb:
        'The whole class — every paper in it — for less than buying them separately. Access until you pass.',
      priceKey: classKey,
      paperCode: null,
      basePrice: classAmt,
      label: 'Get the Class Pass',
      highlighted: false,
    });
  }
  plans.push({
    key: 'practice',
    name: 'Practice Subscription',
    price: `$${PRICES_CAD.PRACTICE_MONTHLY}/mo`,
    blurb:
      'The full question bank, unlimited practice exams, and the exam simulator — with elaborated feedback. No guided lessons or tutor.',
    priceKey: PRICE_KEYS.PRACTICE_MONTHLY,
    paperCode: null,
    basePrice: PRICES_CAD.PRACTICE_MONTHLY,
    label: 'Choose a paper →',
    highlighted: false,
    // Per-paper: route to the picker so the subscription is scoped to a chosen paper.
    href: '/subscribe',
  });

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Unlock"
        title="Get the full platform"
        sub="You’ve seen the first lesson. Unlock everything — the full question bank, the exam simulator, spaced-repetition review, and your instructor. Access until you pass, no monthly clock."
      />
      <div className="grid items-stretch gap-5 md:grid-cols-3">
        {plans.map((p) => (
          <Card
            key={p.key}
            padding="lg"
            className={`flex flex-col gap-3 ${p.highlighted ? 'ring-2 ring-accent' : ''}`}
          >
            {p.highlighted && <Badge tone="neutral">Best for one exam</Badge>}
            <h2 className="font-serif text-card-h3 font-semibold text-text">{p.name}</h2>
            <span className="font-mono text-display-2 font-bold text-text">{p.price}</span>
            <p className="text-body text-text-secondary">{p.blurb}</p>
            <div className="mt-auto pt-2">
              {p.href ? (
                <Button asChild fullWidth variant={p.highlighted ? 'primary' : 'ghost'}>
                  <Link href={p.href}>{p.label}</Link>
                </Button>
              ) : (
                <CheckoutWithPromo
                  priceKey={p.priceKey}
                  paperCode={p.paperCode}
                  basePrice={p.basePrice}
                  label={p.label}
                  highlighted={p.highlighted}
                />
              )}
            </div>
          </Card>
        ))}
      </div>
      <Badge tone="amber">Access until you pass — no clock, no paying twice</Badge>
      <p className="text-label text-text-muted">
        <Link href="/learn" className="text-accent underline-offset-2 hover:underline">
          Keep studying free
        </Link>{' '}
        — your first lesson stays open.
      </p>
    </div>
  );
}
