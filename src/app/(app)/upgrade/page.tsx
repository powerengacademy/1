import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, SectionHeading } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { createClient } from '@/lib/supabase/server';
import {
  PAPER_CODES,
  PAPERS_BY_CLASS,
  PAPER_TO_CLASS,
  PRICE_KEYS,
  PRICES_CAD,
  type PaperCode,
} from '@/contracts';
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
  /** Sibling papers in the class — rendered as switch chips so the learner can
   *  pick WHICH paper the Pass buys without leaving the page. */
  paperOptions?: readonly PaperCode[];
}

/**
 * In-app upgrade / checkout (the destination every paywall lock points at). Keeps the
 * learner INSIDE the app — no eject to the marketing /pricing — and offers exactly the
 * plans that fit their class: their Paper Pass (the focused paper), the Class Pass, and
 * the Practice subscription, each with a promo field. Checkout success returns to
 * /account; the Stripe webhook grants the entitlement and the locks open.
 */
export default async function UpgradePage({
  searchParams,
}: {
  searchParams?: { paper?: string };
}) {
  const profile = await getProfile();

  // ?paper=<code>: the paper the learner just tried to open (e.g. a locked 3A2
  // in the exam picker). It overrides the profile's focused paper AND decides
  // the class we price — clicking 3A2 must never quote them 3A1.
  const requested: PaperCode | null =
    searchParams?.paper && (PAPER_CODES as readonly string[]).includes(searchParams.paper)
      ? (searchParams.paper as PaperCode)
      : null;

  // Resolve the focused paper's CODE (the Paper Pass needs it or it fails closed).
  let paperCode: string | null = requested;
  if (!paperCode && profile?.targetPaper) {
    const supabase = createClient();
    const { data } = await supabase
      .from('papers')
      .select('code')
      .eq('id', profile.targetPaper)
      .maybeSingle();
    paperCode = (data as { code: string } | null)?.code ?? null;
  }

  const cls = requested ? PAPER_TO_CLASS[requested] : (profile?.targetClass ?? null);

  // The pass pricing helpers only accept numbered classes (not specialty tickets).
  const numCls: ClassPassLevel | null =
    cls && (CLASS_PASS_LEVELS as readonly string[]).includes(cls) ? (cls as ClassPassLevel) : null;

  // No paper resolved (no ?paper AND no focused paper on the profile) but the
  // class is a real numbered one: default to its FIRST paper so the Paper Pass
  // card + paper picker always render — the learner switches to their real paper
  // via the chips. Without this, a numbered-class learner with no focused paper
  // saw NO Paper Pass and no way to pick one.
  const classPapers = numCls ? (PAPERS_BY_CLASS[numCls] ?? null) : null;
  if (!paperCode && classPapers && classPapers[0]) {
    paperCode = classPapers[0];
  }
  const paperKey = numCls ? paperPassPriceKey(numCls) : null;
  const classKey = numCls ? classPassPriceKey(numCls) : null;
  const paperAmt = numCls ? paperPassPrice(numCls) : null;
  const classAmt = numCls ? classPassPrice(numCls) : null;

  const plans: UpgradePlan[] = [];
  // Paper Pass only when we know the exact paper (else checkout fails closed).
  const siblingPapers = classPapers;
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
      label: `Get Paper ${paperCode}`,
      highlighted: true,
      paperOptions: siblingPapers && siblingPapers.length > 1 ? siblingPapers : undefined,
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
  // The monthly alternative rides on every unlock screen (founder): rent it
  // all instead of owning one paper. Guarantee stays exclusive to the Passes.
  plans.push({
    key: 'all_access',
    name: 'All-Access · Monthly',
    price: `$${PRICES_CAD.ALL_ACCESS_MONTHLY}/mo`,
    blurb:
      'Everything, every class — all lessons, the full bank, the simulator, and your instructor at 400 messages a day. Cancel anytime. The pass guarantee stays with the Passes.',
    priceKey: PRICE_KEYS.ALL_ACCESS_MONTHLY,
    paperCode: null,
    basePrice: PRICES_CAD.ALL_ACCESS_MONTHLY,
    label: 'Go All-Access',
    highlighted: false,
  });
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

  // A guided plan (Paper/Class Pass) is what actually unlocks lessons + the tutor.
  // When none can be built for this class, Practice is the lone card — which would
  // otherwise orphan in a 3-col grid AND contradict the "your instructor" promise.
  const hasGuidedPlan = plans.some((p) => p.key === 'paper' || p.key === 'class');
  // Keep 1-2 cards centered instead of left-aligned in a 3-wide grid.
  const gridCols =
    plans.length === 1
      ? 'md:grid-cols-1 md:mx-auto md:max-w-md'
      : plans.length === 2
        ? 'md:grid-cols-2 md:mx-auto md:max-w-2xl'
        : plans.length === 3
          ? 'md:grid-cols-3'
          : 'md:grid-cols-2 xl:grid-cols-4';

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Unlock"
        title="Get the full platform"
        sub="You’ve seen the first lesson. Unlock everything — the full question bank, the exam simulator, spaced-repetition review, and your instructor. Access until you pass, no monthly clock."
      />
      <div className={`grid items-stretch gap-5 ${gridCols}`}>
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
            {p.paperOptions && (
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
                  Which paper?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {p.paperOptions.map((code) => (
                    <Link
                      key={code}
                      href={`/upgrade?paper=${code}`}
                      aria-current={code === p.paperCode ? 'true' : undefined}
                      className={`inline-flex min-h-[36px] items-center rounded-md border px-3 font-mono text-[13px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        code === p.paperCode
                          ? 'border-accent bg-accent text-text-on-accent'
                          : 'border-border bg-surface-2 text-text-secondary hover:border-accent hover:text-accent'
                      }`}
                    >
                      {code}
                    </Link>
                  ))}
                </div>
              </div>
            )}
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
      {!hasGuidedPlan && (
        <Card padding="lg" className="flex flex-col items-start gap-3">
          <h2 className="font-serif text-card-h3 font-semibold text-text">
            Want guided lessons and your instructor?
          </h2>
          <p className="text-body text-text-secondary">
            Those come with a Paper or Class Pass. There isn’t one for your class here yet — find the
            pass for your ticket in the catalog.
          </p>
          <Button asChild variant="ghost">
            <Link href="/courses">Browse the catalog</Link>
          </Button>
        </Card>
      )}
      <p className="text-label uppercase tracking-label text-warning-text">
        Access until you pass — no clock, no paying twice
      </p>
      <p className="text-label text-text-muted">
        <Link href="/learn" className="text-accent underline-offset-2 hover:underline">
          Keep studying free
        </Link>{' '}
        — your first lesson stays open.
      </p>
    </div>
  );
}
