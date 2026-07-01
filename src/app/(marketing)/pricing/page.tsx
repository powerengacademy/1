import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Lock, ShieldCheck } from 'lucide-react';
import { Button, Card, Container, Eyebrow, SectionHeading, Stat } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { CONTENT_FACTS, PRICES_CAD, SITE, formatCount } from '@/contracts';
import {
  CLASS_PASS_LEVELS,
  classPassPrice,
  classPassPriceKey,
  paperPassPrice,
  EXTERNAL_REFERENCE_FEES,
  INCUMBENT_PRICE_PER_PAPER_CAD,
  INCUMBENT_THIRD_CLASS_CAD,
  PRICING_PLANS,
} from '@/modules/payments/pricing';
import { PlanCard } from '@/modules/payments/components/plan-card';
import { absoluteUrl } from '@/modules/marketing';

/**
 * Pricing page — the Paper Pass model (CLAUDE.md §2; docs/PRICING_AND_LAUNCH_STRATEGY.md).
 * Order: own-your-ticket hook, the value anchor vs the textbook that can't teach,
 * the plan ladder (Free / Paper Pass hero / Class Pass), the
 * separate Practice subscription, the per-class price strip, trust reassurance,
 * and one CTA. Honest by design: real prices from constants, no superlatives, the
 * tutor is described by behavior (never "AI tutor"), no pass rate we have not earned.
 */
const paper4th = paperPassPrice('4th') ?? 0;
const paper3rd = paperPassPrice('3rd') ?? 0;

export const metadata: Metadata = {
  title: 'Pricing',
  description: `Own the paper you're writing. A Paper Pass is $${paper4th} (4th class) or $${paper3rd} (3rd class) — one payment, yours until you pass, no monthly clock. A single textbook alone runs $${INCUMBENT_PRICE_PER_PAPER_CAD}+ and can't teach you. Start free.`,
  alternates: { canonical: absoluteUrl('/pricing') },
  openGraph: {
    title: `Pricing · ${SITE.name}`,
    description: `One payment for the paper you're writing — yours until you pass. Paper Pass from $${paper4th}. Or the whole class, or every class. Start free, no card.`,
    url: absoluteUrl('/pricing'),
    type: 'website',
  },
};

const byId = (id: string) => PRICING_PLANS.find((p) => p.id === id)!;

export default function PricingPage() {
  const fullPlatform = ['free', 'paper_pass', 'class_pass'].map(byId);
  const practice = byId('practice_sub');
  const teams = byId('corporate');

  return (
    <div className="contents">
      {/* 1 — Own-your-ticket hook. */}
      <Container as="section" className="pb-14 pt-10 sm:pb-18 sm:pt-14">
        <Reveal standalone className="flex flex-col items-center gap-6 text-center">
          <Eyebrow>Your ticket, fairly priced</Eyebrow>
          <h1 className="max-w-3xl font-serif text-display-1 font-semibold leading-tight text-text">
            Own the paper you&rsquo;re writing.{' '}
            <span className="text-accent">Yours until you pass.</span>
          </h1>
          <p className="max-w-prose text-sub text-text-secondary">
            One payment for the exact paper you&rsquo;re sitting — every lesson, the full question
            bank, the exam simulator, and a tutor that knows your weak spots. No monthly clock. No
            six-month meter. You keep access until you pass — and if the exam goes badly, we reopen
            it free. You never pay to fail.
          </p>
          <div className="flex flex-col items-center gap-2">
            <Button asChild size="lg">
              <Link href="/onboarding">Start free</Link>
            </Button>
            <span className="text-label text-text-muted">
              Your first lesson is free. No card required.
            </span>
          </div>
        </Reveal>
      </Container>

      {/* 1.5 — THE canonical price answer, directly under the hero (blind-panel
          top funnel fix): a shift worker should know THEIR number in five
          seconds, without reconciling figures scattered across four sections.
          Every number from the pricing module — never hardcoded. */}
      <Container as="section" className="pb-4">
        <Reveal standalone className="mx-auto max-w-2xl">
          <div className="overflow-hidden rounded-xl border border-border bg-surface-1 shadow-card">
            <table className="w-full text-left">
              <caption className="sr-only">Price by class — one-time payments, yours until you pass</caption>
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-text-muted sm:px-6">
                    Your class
                  </th>
                  <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-text-muted sm:px-6">
                    One paper
                  </th>
                  <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-text-muted sm:px-6">
                    The whole class
                  </th>
                </tr>
              </thead>
              <tbody>
                {(['4th', '3rd'] as const).map((level) => (
                  <tr key={level} className="border-b border-border last:border-b-0">
                    <th scope="row" className="px-4 py-4 text-body font-semibold text-text sm:px-6">
                      {level} Class
                    </th>
                    <td className="px-4 py-4 font-mono text-lg font-bold tabular-nums text-text sm:px-6">
                      ${paperPassPrice(level)}
                      <span className="ml-1.5 font-sans text-label font-normal text-text-muted">one-time</span>
                    </td>
                    <td className="px-4 py-4 font-mono text-lg font-bold tabular-nums text-text sm:px-6">
                      ${classPassPrice(level).toLocaleString()}
                      <span className="ml-1.5 font-sans text-label font-normal text-text-muted">one-time</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-border bg-surface-2 px-4 py-3 text-body-sm text-text-secondary sm:px-6">
              Every price CAD, one payment, yours until you pass — fail the sitting and access
              reopens free. Just want the drill bank? Practice is ${PRICES_CAD.PRACTICE_MONTHLY}/mo,
              optional, cancel anytime.
            </p>
          </div>
        </Reveal>
      </Container>

      <Divider />

      {/* 2 — The plan ladder FIRST (founder): lead with the path, then justify price. */}
      <Container as="section" className="py-16 sm:py-20">
        <SectionHeading
          eyebrow="Choose your path"
          title="Pay for the paper, the class, or the whole ladder."
          className="mx-auto"
        />
        <RevealGroup className="mt-10 grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
          {fullPlatform.map((plan) => (
            <Reveal key={plan.id} className="min-w-0">
              <PlanCard plan={plan} />
            </Reveal>
          ))}
        </RevealGroup>

        {/* Per-class pass prices — transparent, no hidden numbers. */}
        <div className="mt-10">
          <p className="mb-3 text-center text-label uppercase tracking-label text-text-muted">
            Class passes — one-time, by class
          </p>
          <div className="mx-auto grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border [&>*:last-child]:col-span-2 sm:grid-cols-5 sm:[&>*:last-child]:col-span-1">
            {CLASS_PASS_LEVELS.map((level) => {
              const comingSoon = classPassPriceKey(level) === null;
              return (
                <div
                  key={level}
                  className="flex min-w-0 flex-col items-center gap-0.5 bg-surface-1 p-4 text-center sm:p-5"
                >
                  <span className="font-mono text-xl font-bold text-text">
                    {/* Coming-soon tiers aren't sold yet — mark the figure as planned,
                        not a locked-in committed price. */}
                    {comingSoon ? '~' : ''}${classPassPrice(level).toLocaleString()}
                  </span>
                  <span className="text-micro uppercase tracking-wide text-text-muted">
                    {level} Class
                  </span>
                  {/* Only 4th + 3rd are sold today; flag the rest so the strip has no
                      priced-but-unbuyable dead ends (audit). */}
                  {comingSoon && (
                    <span className="text-micro uppercase tracking-wide text-accent">
                      Coming soon
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Trust reassurance — no dark patterns. Scoped to the ladder just shown
            (Free / Paper Pass / Class Pass), which are all one-time or free — the
            "cancel anytime" line belongs on the Practice Subscription card below,
            not here, where it would contradict this ladder's own "no monthly
            clock" pitch. */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-label text-text-muted">
          <span className="flex items-center gap-1.5">
            <Lock aria-hidden className="size-4" /> Secure checkout via Stripe
          </span>
          <span className="flex items-center gap-1.5">
            <Check aria-hidden className="size-4" /> Transparent total — no hidden fees
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="size-4" /> Access until you pass — no monthly clock
          </span>
        </div>
        {/* Stated once, globally — every price on this page is CAD, so no individual
            price needs its own currency tag (only the Practice card used to carry one). */}
        <p className="mt-3 text-center text-[13px] text-text-muted">All prices in CAD.</p>
      </Container>

      <Divider />

      {/* 2.5 — Kill the cheap-monthly objection head-on: a subscription prices the
          month; a Pass prices the outcome. Honest by design: no competitor named,
          no invented totals — we attack renting-as-the-ONLY-option, and point at
          our own honest monthly below. */}
      <Container as="section" className="py-16 sm:py-20">
        <Reveal standalone className="mx-auto max-w-2xl">
          <Card variant="feature" padding="lg" className="flex flex-col gap-4">
            <Eyebrow>Seen exam prep for $19 a month?</Eyebrow>
            <p className="font-serif text-card-h3 font-semibold text-text">
              A subscription prices the month. A Pass prices the outcome.
            </p>
            <ul className="flex flex-col gap-2 text-body text-text-secondary">
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  Monthly prep stays cheap only if you pass fast. Shift work, overtime, a moved
                  exam date — the meter runs through all of it, and &ldquo;launch pricing&rdquo;
                  rarely stays launch pricing.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  The day a subscription stops, everything you built disappears — the bank, the
                  reviews, your progress. A Pass has no meter: one payment, yours until you pass.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  Even the worst case is covered: fail the exam, show us the result, and we reopen
                  your full access free. You never pay to fail. (ABSA&rsquo;s re-write fee alone is
                  ${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} per paper.)
                </span>
              </li>
            </ul>
            <p className="text-body text-text-secondary">
              Monthly billing isn&rsquo;t the villain — we sell an honest one below, for engineers
              who only want the drill bank. Renting just shouldn&rsquo;t be the only way
              you&rsquo;re allowed to study.
            </p>
            {/* Substantiation, not just assertion (blind-panel trust fix): the
                guarantee's plain-English mechanics live in the Terms. */}
            <Link
              href="/terms"
              className="inline-flex min-h-[44px] w-fit items-center font-medium text-accent underline underline-offset-4"
            >
              The guarantee, in plain terms →
            </Link>
          </Card>
        </Reveal>
      </Container>

      <Divider />

      {/* 3 — The value anchor: cheaper than the book that can't teach (now AFTER the
          plans — lead with the path, then justify the price). */}
      <Container as="section" className="py-16 sm:py-20">
        <Reveal standalone className="mx-auto max-w-2xl">
          <Card variant="feature" padding="lg" className="flex flex-col gap-3">
            <p className="font-serif text-card-h3 font-semibold text-text">
              A 4th-class paper here is ${paper4th}. The competing textbook and practice exam alone
              are ${INCUMBENT_PRICE_PER_PAPER_CAD}+ — and can&rsquo;t teach you.
            </p>
            <ul className="flex flex-col gap-2 text-body text-text-secondary">
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  Competing prep is ${INCUMBENT_PRICE_PER_PAPER_CAD}+ per paper for a textbook and a
                  practice exam — with no teaching, no adaptation, no help when you stall.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  A full 3rd Class can run roughly $
                  {INCUMBENT_THIRD_CLASS_CAD.toLocaleString()} in those materials. Here a Class Pass
                  is ${classPassPrice('3rd').toLocaleString()} — guided, adaptive, until you pass.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  A full 4th class costs $
                  {EXTERNAL_REFERENCE_FEES.panGlobal4thClassBooksCad.low.toLocaleString()}&ndash;$
                  {EXTERNAL_REFERENCE_FEES.panGlobal4thClassBooksCad.high.toLocaleString()} in
                  PanGlobal books alone — before a single hour of teaching. The ABSA re-exam fee is $
                  {EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} per paper.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>
                  Passing a class is a real raise — the ticket moves you up the ladder and your pay
                  with it. The Pass is a rounding error against what it earns.
                </span>
              </li>
            </ul>
          </Card>
        </Reveal>
      </Container>

      <Divider />

      {/* 4 — The separate Practice subscription (product #2). */}
      <Container as="section" className="py-16 sm:py-20">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_0.8fr] lg:gap-12">
          <Reveal standalone className="flex flex-col gap-4">
            <Eyebrow>Just want to drill?</Eyebrow>
            <h2 className="font-serif text-display-2 font-semibold leading-tight text-text">
              The Practice Subscription
            </h2>
            <p className="max-w-prose text-body text-text-secondary">
              Already have your materials and just want a fully audited question bank —{' '}
              {formatCount(CONTENT_FACTS.questionCount)} original questions with independently
              audited answer keys? Get the full bank, unlimited practice exams, and the{' '}
              {CONTENT_FACTS.examSimQuestions}-question simulator for $
              {PRICES_CAD.PRACTICE_MONTHLY}/month — with elaborated feedback that explains every
              wrong answer. No guided lessons, no tutor. Cancel anytime, or upgrade to a Paper Pass
              whenever you want the full platform.
            </p>
          </Reveal>
          <Reveal standalone className="min-w-0">
            <PlanCard plan={practice} />
          </Reveal>
        </div>
      </Container>

      <Divider />

      {/* 5 — Teams. */}
      <Container as="section" className="py-16 sm:py-20">
        <Reveal standalone>
          <Card
            variant="feature"
            padding="lg"
            className="flex flex-col items-center gap-4 text-center"
          >
            <Eyebrow>For plants &amp; employers</Eyebrow>
            <h2 className="font-serif text-display-2 font-semibold text-text">{teams.name}</h2>
            <p className="max-w-prose text-body text-text-secondary">
              {teams.tagline} Volume pricing, centralized billing, and team progress reporting.
            </p>
            <Button asChild variant="ghost">
              <Link href="mailto:teams@powerengacademy.com?subject=Corporate%20seats">{teams.cta}</Link>
            </Button>
          </Card>
        </Reveal>
      </Container>

      <Divider />

      {/* 6 — Single strong CTA. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal
          standalone
          className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center"
        >
          <h2 className="font-serif text-display-2 font-semibold text-text">Start free. Earn it.</h2>
          <p className="max-w-prose text-sub text-text-secondary">
            Take the first lesson and watch your readiness number appear — before you pay a cent. If
            it doesn&rsquo;t move, you&rsquo;ve spent nothing.
          </p>
          <Button asChild size="lg">
            <Link href="/onboarding">Start free</Link>
          </Button>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-6">
            {/* Matches the canonical table + the Paper Pass card's "From $399" —
                the closer must never introduce a number the page hasn't taught. */}
            <Stat value={`$${paper4th}`} label="4th-class paper · one-time" />
            <Stat value="∞" label="Access until you pass" tone="live" />
            <Stat value="$0" label="To start — no card" tone="live" />
          </div>
          <p className="max-w-prose text-center text-[14px] text-text-muted">
            {SITE.notAffiliatedDisclaimer}
          </p>
        </Reveal>
      </Container>
    </div>
  );
}

/** A crisp 1px section divider — the calm structural device of the funnel. */
function Divider() {
  return (
    <Container>
      <div className="border-t border-border" />
    </Container>
  );
}
