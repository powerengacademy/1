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
import {
  BANK_UPGRADE_CREDIT,
  PRICES_CAD,
  PRICE_KEYS,
  type ClassLevel,
  type SubscriptionTier,
} from '@/contracts';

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
export type BillingInterval = 'one_time' | 'month' | 'quarter' | 'year';

/**
 * Maps a Stripe price-lookup key to the tier it grants on successful payment.
 * The webhook uses this to set subscriptions.tier; the resolver reads that tier.
 */
export const PRICE_KEY_TO_TIER: Record<PriceKey, SubscriptionTier> = {
  // Question Bank (monthly or Exam Season) → the 'practice' tier: bank + practice +
  // mocks + readiness, per paper. No guided lessons, no tutor.
  [PRICE_KEYS.PRACTICE_MONTHLY]: 'practice',
  [PRICE_KEYS.PRACTICE_QUARTERLY]: 'practice',
  // Academy Paper Pass + Class Pass are one-time grants → 'level_pass' tier (an
  // enrollment, not a subscription). Paper-vs-class rides in checkout metadata.
  [PRICE_KEYS.PAPER_PASS_4TH]: 'level_pass',
  [PRICE_KEYS.PAPER_PASS_3RD]: 'level_pass',
  [PRICE_KEYS.CLASS_PASS_4TH]: 'level_pass',
  [PRICE_KEYS.CLASS_PASS_3RD]: 'level_pass',
  [PRICE_KEYS.CORPORATE_SEAT]: 'corporate',
  // Grandfathered All-Access subscribers keep their tier on renewal events.
  [PRICE_KEYS.ALL_ACCESS_MONTHLY]: 'all_access',
  // Retired $49 switch — never grants a tier, so a stray event can't elevate access.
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
    priceKey === PRICE_KEYS.PRACTICE_QUARTERLY ||
    priceKey === PRICE_KEYS.ALL_ACCESS_MONTHLY ||
    priceKey === PRICE_KEYS.CORPORATE_SEAT
  );
}

/** The Stripe Checkout mode a price key requires. */
export function checkoutModeForPriceKey(priceKey: string): 'payment' | 'subscription' {
  return isRecurringPriceKey(priceKey) ? 'subscription' : 'payment';
}

/** Whether a price key buys the Question Bank (either billing cadence). */
export function isBankPriceKey(priceKey: string | null | undefined): boolean {
  return priceKey === PRICE_KEYS.PRACTICE_MONTHLY || priceKey === PRICE_KEYS.PRACTICE_QUARTERLY;
}

/** Whether a price key buys the Academy (a one-time Paper or Class Pass). */
export function isAcademyPriceKey(priceKey: string | null | undefined): boolean {
  return (
    priceKey === PRICE_KEYS.PAPER_PASS_4TH ||
    priceKey === PRICE_KEYS.PAPER_PASS_3RD ||
    priceKey === PRICE_KEYS.CLASS_PASS_4TH ||
    priceKey === PRICE_KEYS.CLASS_PASS_3RD
  );
}

// ---------------------------------------------------------------------------
// Exam-date-aware bank recommendation (honest, personalized price framing)
// ---------------------------------------------------------------------------

/** Average days per month, for turning an exam date into billed months. */
const DAYS_PER_MONTH = 30.44;

export interface BankPlanQuote {
  /** Months of study until the exam (≥ 1). */
  months: number;
  /** Total cost if paid monthly over that span. */
  monthlyTotalCad: number;
  /** Total cost if paid by 3-month Exam Season over that span. */
  seasonTotalCad: number;
  /** The cheaper cadence for this learner (monthly wins ties: less commitment). */
  recommended: 'monthly' | 'season';
  /** How much the recommended cadence saves vs the other (≥ 0). */
  savingsCad: number;
}

/**
 * Given days until the learner's exam, what each bank cadence would actually cost
 * them through exam day, and which is cheaper. Pure. We recommend the CHEAPER one,
 * even when that is the lower-revenue monthly plan: the trust is worth more than $18.
 * Unknown / past dates assume a typical 3-month prep.
 */
export function quoteBankPlans(daysToExam: number | null | undefined): BankPlanQuote {
  const days =
    typeof daysToExam === 'number' && Number.isFinite(daysToExam) && daysToExam > 0
      ? daysToExam
      : 3 * DAYS_PER_MONTH;
  const months = Math.max(1, Math.ceil(days / DAYS_PER_MONTH));
  const monthlyTotalCad = months * PRICES_CAD.PRACTICE_MONTHLY;
  const seasonTotalCad =
    Math.ceil(months / PRICES_CAD.PRACTICE_QUARTERLY_MONTHS) * PRICES_CAD.PRACTICE_QUARTERLY;
  const recommended = seasonTotalCad < monthlyTotalCad ? 'season' : 'monthly';
  return {
    months,
    monthlyTotalCad,
    seasonTotalCad,
    recommended,
    savingsCad: Math.abs(monthlyTotalCad - seasonTotalCad),
  };
}

/** Effective monthly cost of the Exam Season, for "≈ $33/mo" framing. */
export function seasonMonthlyEquivalent(): number {
  return Math.round((PRICES_CAD.PRACTICE_QUARTERLY / PRICES_CAD.PRACTICE_QUARTERLY_MONTHS) * 100) / 100;
}

/**
 * The Question Bank → Academy upgrade credit, in CAD, from the learner's bank
 * payments (amounts in CAD, paid within the credit window). Pure; capped.
 */
export function bankUpgradeCreditCad(paymentsCad: readonly number[]): number {
  const total = paymentsCad.reduce((sum, n) => sum + (Number.isFinite(n) && n > 0 ? n : 0), 0);
  return Math.min(BANK_UPGRADE_CREDIT.CAP_CAD, Math.round(total * 100) / 100);
}

export interface PlanFeature {
  text: string;
  /** false = explicitly NOT included (rendered muted/struck on the card). */
  included: boolean;
}

/** Where a plan sits in the ladder: the bank is the front door, the Academy the upsell. */
export type PlanGroup = 'free' | 'bank' | 'academy' | 'teams';

export interface PricingPlan {
  /** Stable id used as a React key + analytics label. */
  id: string;
  /** Ladder position: the pricing page leads with 'bank', presents 'academy' as the upgrade. */
  group: PlanGroup;
  name: string;
  /** The tier this plan corresponds to (free has no purchase). */
  tier: SubscriptionTier;
  /** Stripe price key, or null for the Free plan / per-paper Academy cards. */
  priceKey: PriceKey | null;
  /** Display price in CAD, or null for "contact us". */
  priceCad: number | null;
  /** True when priceCad is a "from" starting price (varies by class). */
  priceFrom: boolean;
  interval: BillingInterval | null;
  /** Short price caption, e.g. "per month, cancel anytime". */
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
 * The published plan ladder (2026-12, docs/BUSINESS_PLAN.md). The Question Bank is
 * the front door (monthly is the hero: lowest commitment, answers the $75/mo
 * incumbent directly; Exam Season is the commitment option for a known exam date).
 * The Academy is the upgrade for the few who need teaching, priced per paper/class
 * and credited with recent bank payments. Copy states real capabilities only; never
 * a pass rate we have not earned.
 */
export const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: 'free',
    group: 'free',
    name: 'Free',
    tier: 'free',
    priceKey: null,
    priceCad: 0,
    priceFrom: false,
    interval: null,
    priceCaption: 'no card',
    tagline: 'Take the placement check and get your readiness number.',
    cta: 'Start the free check',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Placement check on the paper you are writing', included: true },
      { text: 'Your readiness number, by SOPEEC section', included: true },
      { text: 'The first guided lesson of your paper', included: true },
      { text: 'Steam tables and formula tools', included: true },
      { text: 'The full question bank and timed mocks', included: false },
    ],
  },
  {
    id: 'bank_monthly',
    group: 'bank',
    name: 'Question Bank',
    tier: 'practice',
    priceKey: PRICE_KEYS.PRACTICE_MONTHLY,
    priceCad: PRICES_CAD.PRACTICE_MONTHLY,
    priceFrom: false,
    interval: 'month',
    priceCaption: 'per month, cancel anytime',
    tagline: 'Every question for the paper you are writing. Switch papers free.',
    cta: 'Get the bank',
    highlighted: true,
    contactSales: false,
    features: [
      { text: 'The full verified bank for your paper, every question explained', included: true },
      { text: 'Adaptive practice that goes after your weak objectives', included: true },
      { text: '100-question timed mocks, weighted like the real paper', included: true },
      { text: 'Fresh-question memory: no repeats until you have seen the rest', included: true },
      { text: 'Honest readiness: answers you might remember count for less', included: true },
      { text: 'Spaced review of everything you miss', included: true },
      { text: 'Switch to another paper any time, free', included: true },
    ],
  },
  {
    id: 'bank_season',
    group: 'bank',
    name: 'Exam Season',
    tier: 'practice',
    priceKey: PRICE_KEYS.PRACTICE_QUARTERLY,
    priceCad: PRICES_CAD.PRACTICE_QUARTERLY,
    priceFrom: false,
    interval: 'quarter',
    priceCaption: 'every 3 months, cancel anytime',
    tagline: `The same bank for a 3-month run at your exam. Works out to $${seasonMonthlyEquivalent()} a month.`,
    cta: 'Get Exam Season',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Everything in the Question Bank', included: true },
      {
        text: `Save $${PRICES_CAD.PRACTICE_MONTHLY * PRICES_CAD.PRACTICE_QUARTERLY_MONTHS - PRICES_CAD.PRACTICE_QUARTERLY} on 3 months`,
        included: true,
      },
      { text: 'Best when your exam is 2 to 3 months out', included: true },
    ],
  },
  {
    id: 'paper_pass',
    group: 'academy',
    name: 'Academy: one paper',
    tier: 'level_pass',
    // Price + Stripe key vary by paper (4th $399 / 3rd $449); the funnel resolves
    // the exact paper, so the card itself binds no single key.
    priceKey: null,
    priceCad: PRICES_CAD.PAPER_PASS['4th'],
    priceFrom: true,
    interval: 'one_time',
    priceCaption: 'per paper, one payment',
    tagline: 'Guided lessons and a tutor for the paper that questions alone have not cracked.',
    cta: 'See the Academy',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Everything in the Question Bank', included: true },
      { text: 'Every guided lesson for your paper, built from first principles', included: true },
      { text: 'The tutor, 60 messages a day, on your weak spots', included: true },
      { text: 'Access until you pass. Fail and show us the result: access reopens free', included: true },
      {
        text: `Your last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of bank payments come off the price (up to $${BANK_UPGRADE_CREDIT.CAP_CAD})`,
        included: true,
      },
    ],
  },
  {
    id: 'class_pass',
    group: 'academy',
    name: 'Academy: whole class',
    tier: 'level_pass',
    // Price varies by class ($699 4th / $1,499 3rd); the class is chosen in the funnel.
    priceKey: null,
    priceCad: PRICES_CAD.LEVEL_PASS['4th'],
    priceFrom: true,
    interval: 'one_time',
    priceCaption: 'per class, one payment',
    tagline: 'Every paper in your class, taught start to finish, for less than buying them one by one.',
    cta: 'See the Academy',
    highlighted: false,
    contactSales: false,
    features: [
      { text: 'Everything in Academy: one paper, for every paper in the class', included: true },
      { text: 'Access until you pass, no recurring bill', included: true },
      { text: 'Bank payments credited the same way', included: true },
    ],
  },
  {
    id: 'corporate',
    group: 'teams',
    name: 'Teams',
    tier: 'corporate',
    priceKey: PRICE_KEYS.CORPORATE_SEAT,
    priceCad: null,
    priceFrom: false,
    interval: 'year',
    priceCaption: 'per seat, volume pricing',
    tagline: 'Get your plant crew ticketed.',
    cta: 'Talk to us',
    highlighted: false,
    contactSales: true,
    features: [
      { text: 'Every paper of every class, per seat', included: true },
      { text: 'Team progress reporting', included: true },
      { text: 'Central billing and seat management', included: true },
    ],
  },
] as const;
