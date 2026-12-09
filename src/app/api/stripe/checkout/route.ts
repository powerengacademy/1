import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { PRICE_KEYS, PAPER_CODES, PAPER_META, TERMS_VERSION, type ClassLevel } from '@/contracts';
import { getPublishedCourseByClass } from '@/modules/catalog';
import { createCheckoutSession, CheckoutValidationError } from '@/modules/payments/checkout';
import { captureServerEvent } from '@/lib/analytics/capture';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { validatePromoCode } from '@/lib/promotions';
import { isStripeConfigured } from '@/modules/payments/stripe';
import { isAcademyPriceKey, isBankPriceKey, type PriceKey } from '@/modules/payments/pricing';
import { computeBankUpgradeCredit } from '@/modules/payments/bank-credit';

/**
 * POST /api/stripe/checkout — create a Stripe Checkout Session for the signed-in
 * user and return its hosted URL for client-side redirect. Stripe is touched
 * lazily (never at build time); returns 503 with a clear message if unconfigured.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  // Only what is SOLD today. All-Access is grandfathered (renewals only) and the paper
  // switch is free (switchPracticePaper), so neither can start a new checkout.
  priceKey: z.enum([
    PRICE_KEYS.PRACTICE_MONTHLY,
    PRICE_KEYS.PRACTICE_QUARTERLY,
    PRICE_KEYS.PAPER_PASS_4TH,
    PRICE_KEYS.PAPER_PASS_3RD,
    PRICE_KEYS.CLASS_PASS_4TH,
    PRICE_KEYS.CLASS_PASS_3RD,
    PRICE_KEYS.CORPORATE_SEAT,
  ]),
  /** For a Paper Pass: which paper (resolved to papers.id server-side). */
  paperCode: z.enum(PAPER_CODES).optional(),
  promoCode: z.string().max(30).optional(),
  /** Clickwrap consent (required): the client MUST send explicit agreement to the Terms at
   *  checkout. z.literal(true) fails the request closed without it, so NO surface can create
   *  a paid session without recorded consent. The version rides into the session metadata. */
  agreedToTerms: z.literal(true),
  termsVersion: z.string().max(20).optional(),
  /** Where checkout returns to: the /start buy page keeps the choice; 'app' returns to the
   *  paper in the learner app (/app/<paper>), which waits there for the plan to open. */
  returnTo: z.enum(['start', 'app']).optional(),
});

/**
 * Each one-time pass key sells exactly one class (the key encodes it), so we
 * derive the course SERVER-SIDE and never trust a client-supplied courseId.
 */
const PASS_KEY_CLASS: Partial<Record<PriceKey, ClassLevel>> = {
  [PRICE_KEYS.PAPER_PASS_4TH]: '4th',
  [PRICE_KEYS.PAPER_PASS_3RD]: '3rd',
  [PRICE_KEYS.CLASS_PASS_4TH]: '4th',
  [PRICE_KEYS.CLASS_PASS_3RD]: '3rd',
};

/** Paper Pass keys MUST resolve to a real paper, or we fail the checkout closed. */
const PAPER_PASS_KEYS = new Set<PriceKey>([
  PRICE_KEYS.PAPER_PASS_4TH,
  PRICE_KEYS.PAPER_PASS_3RD,
]);

export async function POST(req: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: 'Payments are not configured yet. Please try again later.' },
      { status: 503 },
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'You must be signed in to purchase.' }, { status: 401 });
  }

  const limited = await enforceRateLimit('checkout', user.id, 15, 60);
  if (limited) return limited;

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Reuse the user's existing Stripe customer if we have one on file.
  // See note in modules/payments/data.ts: filtered queries mis-infer to `never`
  // under postgrest-js 2.108, so we re-apply the generated Row type.
  const { data: subData } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .not('stripe_customer_id', 'is', null)
    .limit(1)
    .maybeSingle();
  const sub = subData as Database['public']['Tables']['subscriptions']['Row'] | null;

  const origin = req.nextUrl.origin;

  // Validate the promo code server-side before forwarding to Stripe.
  const validatedPromo = parsed.promoCode ? validatePromoCode(parsed.promoCode) : null;

  // Resolve the course + paper SERVER-SIDE from the price key (which encodes the
  // class). Subscriptions need no course. A Paper Pass MUST resolve to a real
  // paper or we FAIL CLOSED — never silently fall back to a whole-class grant at
  // the single-paper price.
  const priceKey = parsed.priceKey as PriceKey;
  let courseId: string | null = null;
  let paperId: string | null = null;

  const passClass = PASS_KEY_CLASS[priceKey];
  if (passClass) {
    const course = await getPublishedCourseByClass(passClass);
    if (!course) {
      return NextResponse.json(
        { error: 'That class is not available for purchase yet.' },
        { status: 400 },
      );
    }
    courseId = course.id;

    if (PAPER_PASS_KEYS.has(priceKey)) {
      if (!parsed.paperCode) {
        return NextResponse.json(
          { error: 'Please choose the paper you are writing.' },
          { status: 400 },
        );
      }
      const { data: paperRow } = await supabase
        .from('papers')
        .select('id')
        .eq('course_id', courseId)
        .eq('code', parsed.paperCode)
        .maybeSingle();
      paperId = (paperRow as { id: string } | null)?.id ?? null;
      if (!paperId) {
        return NextResponse.json(
          { error: 'We could not match that paper. Please try again.' },
          { status: 400 },
        );
      }
    }
  }

  // The Question Bank (monthly or Exam Season) is PER-PAPER: the price key doesn't encode a
  // class, so derive it from the chosen paper, resolve the course + paper, and FAIL CLOSED
  // if none was chosen. The webhook reads paperId from metadata to scope access + focus.
  if (isBankPriceKey(priceKey)) {
    if (!parsed.paperCode) {
      return NextResponse.json(
        { error: 'Please choose the paper you want to practice.' },
        { status: 400 },
      );
    }
    const cls = PAPER_META[parsed.paperCode]?.classLevel;
    const course = cls ? await getPublishedCourseByClass(cls) : null;
    if (!course) {
      return NextResponse.json(
        { error: 'That class is not available for purchase yet.' },
        { status: 400 },
      );
    }
    courseId = course.id;
    const { data: paperRow } = await supabase
      .from('papers')
      .select('id')
      .eq('course_id', courseId)
      .eq('code', parsed.paperCode)
      .maybeSingle();
    paperId = (paperRow as { id: string } | null)?.id ?? null;
    if (!paperId) {
      return NextResponse.json(
        { error: 'We could not match that paper. Please try again.' },
        { status: 400 },
      );
    }
  }

  // Question Bank → Academy credit, computed from Stripe's own paid invoices.
  const bankCreditCad = isAcademyPriceKey(priceKey)
    ? await computeBankUpgradeCredit(sub?.stripe_customer_id ?? null)
    : 0;

  try {
    const { url } = await createCheckoutSession({
      userId: user.id,
      priceKey,
      courseId,
      paperId,
      stripeCustomerId: sub?.stripe_customer_id ?? null,
      customerEmail: user.email ?? null,
      // Land the buyer in the CLASSROOM they just bought (the first-lesson
      // moment), never on account settings — /learn acknowledges the payment
      // via ?checkout=success and serves the next best action immediately.
      // Bank buyers land in the bank console; Academy buyers in the classroom.
      // Bank buyers land on /start/done, which waits for the webhook to grant
      // access before opening the bank (no bounce to the paywall mid-race).
      successUrl: parsed.returnTo === 'app' && parsed.paperCode
        ? `${origin}/app/${parsed.paperCode.toLowerCase()}?checkout=success`
        : isBankPriceKey(priceKey)
          ? `${origin}/start/done`
          : `${origin}/learn?checkout=success`,
      cancelUrl:
        parsed.returnTo === 'app' && parsed.paperCode
          ? `${origin}/app/${parsed.paperCode.toLowerCase()}/unlock?checkout=cancelled`
          : parsed.returnTo === 'start' && parsed.paperCode
          ? `${origin}/start?paper=${parsed.paperCode}&plan=${priceKey === PRICE_KEYS.PRACTICE_QUARTERLY ? 'season' : 'monthly'}&checkout=cancelled`
          : `${origin}/pricing?checkout=cancelled`,
      promoCode: validatedPromo?.code ?? null,
      acceptedTermsVersion: parsed.termsVersion ?? TERMS_VERSION,
      bankCreditCad,
    });
    await captureServerEvent({
      event: 'checkout_started',
      userId: user.id,
      props: { priceKey: parsed.priceKey, paperCode: parsed.paperCode ?? null, bankCreditCad },
    });
    return NextResponse.json({ url });
  } catch (err) {
    if (err instanceof CheckoutValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('[stripe/checkout] failed to create session', err);
    return NextResponse.json({ error: 'Could not start checkout.' }, { status: 500 });
  }
}
