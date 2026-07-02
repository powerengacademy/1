/**
 * @module modules/payments/pricing
 * Pure pricing catalog + Stripe price-key <-> tier mapping. No I/O, no secrets —
 * safe to import from server and client. Display data derives from the shared
 * contracts (PRICES_CAD + PRICE_KEYS) so the pricing page and checkout agree.
 *
 * Value anchor (CLAUDE.md §2, §5.13). HONEST + SOURCED: competing online
 * power-engineering prep providers (e.g. PanGlobal / "Power Engineering 101"-style
 * courses) charge upward of ~$600 per paper for practice exams plus a textbook —
 * with no teaching, no adaptation, and no help when you're stuck. A full 3rd Class
 * (~4 papers) therefore runs ~$2,400+ in their materials alone, versus our
 * guided, adaptive one-time $1,499 class pass. These are DISPLAY anchors only and
 * are deliberately conservative ("upward of"); Stripe is the source of truth for
 * what WE charge. We never label any figure a government "exam paper fee" — these
 * are competitors' course/material prices, not the regulator's exam fee.
 */
import { PRICES_CAD, PRICE_KEYS, type ClassLevel, type SubscriptionTier } from '@/contracts';

/**
 * Competing institutions' per-paper PREP/MATERIAL price we anchor against — a
 * conservative floor ("upward of"), not a government exam fee (CLAUDE.md §2, §13).
 */
export const INCUMBENT_PRICE_PER_PAPER_CAD = 600;

/**
 * Competitors' effective material cost for a full 3rd Class (~4 papers × ~$600).
 * A concrete, conservative value-anchor example; other classes vary by paper
 * count, so we do not fabricate per-class totals beyond this stated comparison.
 */
export const INCUMBENT_THIRD_CLASS_CAD = 2400;

/**
 * Specific, NAMED third-party figures we cite in copy (publisher list prices and
 * the regulator's published re-write fee). These are NOT our prices. Centralized +
 * dated here so the same number is rendered everywhere and a stale figure can't
 * drift between the pricing page and the landing page. Re-verify each against its
 * public source before changing it.
 *
 * Sources (figures verified 2026-06):
 *  - PanGlobal 4th-class textbook set — publisher list-price range (CAD).
 *  - ABSA per-paper exam RE-WRITE fee (CAD), as published by ABSA.
 */
export const EXTERNAL_REFERENCE_FEES = {
  /** ISO month the figures below were last verified against their public source. */
  verifiedOn: '2026-06',
  /** PanGlobal 4th-class textbook set, publisher list price (CAD) — a range. */
  panGlobal4thClassBooksCad: { low: 1400, high: 1500 },
  /** ABSA per-paper exam re-write fee (CAD). Render with .toFixed(2) → "113.10". */
  absaReExamFeePerPaperCad: 113.1,
} as const;

/** Class levels that have a one-time pass, cheapest → dearest. */
export type ClassPassLevel = keyof typeof PRICES_CAD.LEVEL_PASS;
export const CLASS_PASS_LEVELS: readonly ClassPassLevel[] = ['5th', '4th', '3rd', '2nd', '1st'];

/** One-time class-pass price (CAD) for a class level. */
export function classPassPrice(level: ClassPassLevel): number {
  return PRICES_CAD.LEVEL_PASS[level];
}

/**
 * Per-paper one-time price (CAD) for the class a paper belongs to — the HEADLINE
 * Paper Pass price. Returns null for a class not yet sold per-paper.
 */
export function paperPassPrice(classLevel: ClassLevel): number | null {
  const table = PRICES_CAD.PAPER_PASS as Record<string, number>;
  return table[classLevel] ?? null;
}

/**
 * The Stripe price key for a Paper Pass in the given class, or null if that
 * class is not yet sold per-paper. 4th-class papers share one key/price ($399);
 * all 3rd-class papers share another ($449). The specific paper is carried in
 * checkout metadata so fulfillment can grant the correct per-paper entitlement.
 */
export function paperPassPriceKey(classLevel: ClassLevel): PriceKey | null {
  switch (classLevel) {
    case '4th':
      return PRICE_KEYS.PAPER_PASS_4TH;
    case '3rd':
      return PRICE_KEYS.PAPER_PASS_3RD;
    default:
      return null; // 5th / 2nd / 1st keys are added when those papers ship.
  }
}

/**
 * The Stripe price key for a Class Pass in the given class, or null if that class
 * is not yet sold. Class Pass prices differ by class (4th $699 / 3rd $1,499), so
 * each class has its own key/price.
 */
export function classPassPriceKey(classLevel: ClassLevel): PriceKey | null {
  switch (classLevel) {
    case '4th':
      return PRICE_KEYS.CLASS_PASS_4TH;
    case '3rd':
      return PRICE_KEYS.CLASS_PASS_3RD;
    default:
      return null; // 5th / 2nd / 1st keys are added when those classes ship.
  }
}

export interface IncumbentSavings {
  ours: number;
  incumbent: number;
  saved: number;
  /** Whole-number percent saved vs the incumbent. */
  percent: number;
}

/** Savings of a class pass vs the incumbent's effective cost for that class. */
export function classPassSavingsVsIncumbent(
  level: ClassPassLevel,
  incumbentCad: number,
): IncumbentSavings {
  const ours = PRICES_CAD.LEVEL_PASS[level];
  const saved = incumbentCad - ours;
  const percent = Math.round((saved / incumbentCad) * 100);
  return { ours, incumbent: incumbentCad, saved, percent };
}

/** A Stripe price-lookup key (value of PRICE_KEYS). */
export type PriceKey = (typeof PRICE_KEYS)[keyof typeof PRICE_KEYS];

/** Billing cadence for a purchasable plan. */
export type BillingInterval = 'one_time' | 'month' | 'year';

/**
 * Maps a Stripe price-lookup key to the tier it grants on successful payment.
 * The webhook uses this to set subscriptions.tier; the resolver reads that tier.
 */
export const PRICE_KEY_TO_TIER: Record<PriceKey, SubscriptionTier> = {
  // Paper Pass + Class Pass are one-time grants → 'level_pass' tier (an
  // enrollment, not a subscription). The paper-vs-whole-class distinction is
  // carried in checkout metadata, not the tier.
  [PRICE_KEYS.PAPER_PASS_4TH]: 'level_pass',
  [PRICE_KEYS.PAPER_PASS_3RD]: 'level_pass',
  // Practice Exam Subscription → the limited 'practice' tier (bank + exams only).
  [PRICE_KEYS.PRACTICE_MONTHLY]: 'practice',
  // All-Access subscription → everything, every class, while it runs.
  [PRICE_KEYS.ALL_ACCESS_MONTHLY]: 'all_access',
  // Class Pass (whole class) → 'level_pass' tier, granted per class.
  [PRICE_KEYS.CLASS_PASS_4TH]: 'level_pass',
  [PRICE_KEYS.CLASS_PASS_3RD]: 'level_pass',
  [PRICE_KEYS.CORPORATE_SEAT]: 'corporate',
  // The paper-switch is a one-time modification of an existing Practice sub — it never
  // grants a tier (the webhook just re-points the subscription's paper). Map to 'free' so
  // a stray event can never elevate access.
  [PRICE_KEYS.PRACTICE_PAPER_SWITCH]: 'free',
};

/**
 * Resolves the tier a price key grants. Returns 'free' for an unknown key so a
 * stray webhook can never silently elevate access.
 */
export function tierForPriceKey(priceKey: string | null | undefined): SubscriptionTier {
  if (!priceKey) return 'free';
  return PRICE_KEY_TO_TIER[priceKey as PriceKey] ?? 'free';
}

/** Whether a price key is a recurring subscription (vs a one-time pass). */
export function isRecurringPriceKey(priceKey: string): boolean {
  return (
    priceKey === PRICE_KEYS.PRACTICE_MONTHLY ||
    priceKey === PRICE_KEYS.ALL_ACCESS_MONTHLY ||
    priceKey === PRICE_KEYS.CORPORATE_SEAT
  );
}

/** The Stripe Checkout mode a price key requires. */
export function checkoutModeForPriceKey(priceKey: string): 'payment' | 'subscription' {
  return isRecurringPriceKey(priceKey) ? 'subscription' : 'payment';
}

export interface PlanFeature {
  text: string;
  /** false = explicitly NOT included (rendered muted/struck on the card). */
  included: boolean;
}

export interface PricingPlan {
  /** Stable id used as a React key + analytics label. */
  id: string;
  name: string;
  /** The tier this plan corresponds to (free has no purchase). */
  tier: SubscriptionTier;
  /** Stripe price key, or null for the Free plan. */
  priceKey: PriceKey | null;
  /** Display price in CAD, or null for "contact us". */
  priceCad: number | null;
  /** True when priceCad is a "from" starting price (varies by class). */
  priceFrom: boolean;
  interval: BillingInterval | null;
  /** Short price caption, e.g. "per class, one-time". */
  priceCaption: string;
  tagline: string;
  features: PlanFeature[];
  /** Primary CTA label. */
  cta: string;
  /** Visually emphasized as the recommended plan (exactly one). */
  highlighted: boolean;
  /** Corporate routes to a contact flow rather than self-serve checkout. */
  contactSales: boolean;
}

/**
 * The published plan ladder (2026 Paper Pass model). One identity per tier
 * (Hick's Law): Free = "see the standard"; Paper Pass = "the paper I'm writing"
 * (the highlighted hero); Class Pass = "own the whole class". The $69/mo
 * Practice and $109/mo All-Access monthlies are separate subscription products,
 * not primary cards here. Per-paper /
 * per-class prices vary, so those hero cards show a "from" price and route into
 * the funnel to pick the specific paper/class (where the exact price + Stripe
 * key are resolved). We state real, audited counts on the cards; never a pass
 * rate we have not earned.
 */
export const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: 'free',
    name: 'Free — The First Shift',
    tier: 'free',
    priceKey: null,
    priceCad: 0,
    priceFrom: false,
    interval: null,
    priceCaption: 'no card required',
    tagline: 'See the standard for yourself, and watch your readiness number appear.',
    cta: 'Start free',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Your first full guided lesson, start to mastery check', included: true },
      { text: 'The placement diagnostic — SOPEEC-style questions on your paper', included: true },
      { text: 'Your real readiness number on the gauge, before you pay a cent', included: true },
      { text: 'The Instrument Bench — steam tables & formulas, no account needed', included: true },
      { text: 'The full question bank & exam simulator', included: false },
      { text: 'Your instructor (Paper or Class Pass)', included: false },
    ],
  },
  {
    id: 'paper_pass',
    name: 'Paper Pass',
    tier: 'level_pass',
    // Price + Stripe key vary by paper (4th $399 / 3rd $449); the funnel resolves
    // the exact paper, so the card itself binds no single key.
    priceKey: null,
    priceCad: PRICES_CAD.PAPER_PASS['4th'],
    priceFrom: true,
    interval: 'one_time',
    priceCaption: 'per paper, one-time',
    tagline: "The paper you're writing — yours until you pass.",
    cta: 'Choose your paper',
    highlighted: true,
    contactSales: false,
    features: [
      { text: 'Every guided lesson for your paper', included: true },
      { text: 'The full audited question bank', included: true },
      { text: 'The 100-question, 3-hour exam simulator (open-book)', included: true },
      { text: 'Spaced-repetition review + your real readiness score', included: true },
      { text: 'Your instructor, 60 messages / day', included: true },
      { text: 'Access until you pass — one payment, no monthly clock', included: true },
      { text: 'Fail the exam? Show us the result and your access reopens free', included: true },
    ],
  },
  {
    id: 'class_pass',
    name: 'Class Pass',
    tier: 'level_pass',
    // Price varies by class ($699 4th / $1,499 3rd) and the class is chosen in
    // the funnel (which sends courseId to checkout), so the card binds no key.
    priceKey: null,
    priceCad: PRICES_CAD.LEVEL_PASS['4th'],
    priceFrom: true,
    interval: 'one_time',
    priceCaption: 'per class, one-time',
    tagline: 'The whole class, start to ticket — for less than buying each paper.',
    cta: 'Get a Class Pass',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Every paper in the class, end to end', included: true },
      { text: 'Everything in the Paper Pass, for all papers', included: true },
      { text: 'Access until you pass — no recurring bill, no paying twice', included: true },
      { text: 'Your instructor, 60 messages / day', included: true },
    ],
  },
  {
    id: 'practice_sub',
    name: 'Practice Subscription',
    tier: 'practice',
    priceKey: PRICE_KEYS.PRACTICE_MONTHLY,
    priceCad: PRICES_CAD.PRACTICE_MONTHLY,
    priceFrom: false,
    interval: 'month',
    priceCaption: '/ month',
    tagline: 'Just want practice? The full question bank + exam simulator for the paper you are writing, monthly.',
    cta: 'Start practising',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'The full audited bank for your chosen paper', included: true },
      { text: 'Unlimited practice exams + the 100-question simulator', included: true },
      { text: 'Your first lesson free + readiness tracking', included: true },
      { text: `$${PRICES_CAD.PRACTICE_PAPER_SWITCH} to switch to a different paper`, included: true },
      { text: 'Guided lessons', included: false },
      { text: 'The tutor', included: false },
    ],
  },
  {
    id: 'all_access',
    name: 'All-Access',
    tier: 'all_access',
    priceKey: PRICE_KEYS.ALL_ACCESS_MONTHLY,
    priceCad: PRICES_CAD.ALL_ACCESS_MONTHLY,
    priceFrom: false,
    interval: 'month',
    priceCaption: '/ month · cancel anytime',
    tagline: 'Everything, every class — rent the whole academy monthly while you need it.',
    cta: 'Go All-Access',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Every guided lesson, every class — 5th toward 1st as published', included: true },
      { text: 'The full audited bank + the 100-question simulator', included: true },
      { text: 'Your instructor, the Chief — 400 messages / day', included: true },
      { text: 'Spaced-repetition review + your real readiness score', included: true },
      { text: 'Cancel anytime — access ends with the billing period', included: true },
      { text: 'Access-until-you-pass guarantee (Paper & Class Pass only)', included: false },
    ],
  },
  {
    id: 'corporate',
    name: 'Teams',
    tier: 'corporate',
    priceKey: PRICE_KEYS.CORPORATE_SEAT,
    priceCad: null,
    priceFrom: false,
    interval: 'year',
    priceCaption: 'per seat — volume pricing',
    tagline: 'Train your plant team, ticket by ticket.',
    cta: 'Talk to us',
    highlighted: false,
    contactSales: true,
    features: [
      { text: 'Every paper of every class, per seat', included: true },
      { text: 'Team progress reporting', included: true },
      { text: 'Centralized billing & seat management', included: true },
      { text: 'Your instructor, 600 messages / day / seat', included: true },
      { text: 'Priority onboarding & support', included: true },
    ],
  },
] as const;
