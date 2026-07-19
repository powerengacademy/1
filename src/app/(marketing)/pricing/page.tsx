import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Banknote, Check, Lock, ShieldCheck } from 'lucide-react';
import { Button, Card, Container, Eyebrow, SectionHeading } from '@/components/ui';
import { LedgerTableBody, Reveal, RevealGroup } from '@/components/marketing';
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
  const allAccess = byId('all_access');
  const teams = byId('corporate');

  return (
    <div className="contents">
      {/* P1 — THE HOOK + RATE CARD: a full-bleed iron control band with the
          canonical price answer docked as a raised paper instrument. A shift
          worker knows THEIR number in five seconds. Fold zone stays static
          (motion law) — Reveal wrappers only below the fold. */}
      <section aria-labelledby="pricing-heading" className="overflow-hidden bg-iron text-on-iron">
        <Container className="flex flex-col gap-10 py-14 sm:py-20 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_auto] lg:items-center lg:gap-x-14 lg:gap-y-8">
          <div className="order-1 lg:col-start-1 lg:row-start-1">
            <IronEyebrow>Your ticket, fairly priced</IronEyebrow>
            <h1
              id="pricing-heading"
              className="mt-5 max-w-[20ch] font-serif text-[34px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[44px] [text-wrap:balance]"
            >
              Own the paper you&rsquo;re writing.{' '}
              <span className="text-accent-bright">Yours until you pass.</span>
            </h1>
            <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-on-iron-muted">
              One payment for the exact paper you&rsquo;re sitting — every lesson, the full question
              bank, the exam simulator, and a tutor that knows your weak spots. No monthly clock. No
              six-month meter. You keep access until you pass — and if the exam goes badly, we reopen
              it free. You never pay to fail.
            </p>
          </div>
          {/* The rate card — docked instrument, machined iron-800 header. */}
          <div className="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="overflow-hidden rounded-2xl bg-surface-1 text-text shadow-lg">
              <table className="w-full text-left">
                <caption className="sr-only">Price by class — one-time payments, yours until you pass</caption>
                <thead>
                  <tr className="bg-iron-800">
                    <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-on-iron-muted sm:px-6">
                      Your class
                    </th>
                    <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-on-iron-muted sm:px-6">
                      One paper
                    </th>
                    <th scope="col" className="px-4 py-3 font-mono text-label uppercase tracking-label text-on-iron-muted sm:px-6">
                      The whole class
                    </th>
                  </tr>
                </thead>
                <LedgerTableBody
                  rows={(['4th', '3rd'] as const).map((level) => ({
                    label: `${level} Class`,
                    paper: `$${paperPassPrice(level)}`,
                    whole: `$${classPassPrice(level).toLocaleString()}`,
                  }))}
                />
              </table>
              {/* The anchor sits WITH the price — the remedy stated bluntly. */}
              <p className="border-t border-border bg-surface-2 px-4 py-3 text-body-sm text-text-secondary sm:px-6">
                Competing prep runs ${INCUMBENT_PRICE_PER_PAPER_CAD}+ a paper for a textbook and
                practice exams — with no teaching. Every price here is CAD, one payment, yours until
                you pass. Fail the sitting and your access reopens free — that&apos;s the guarantee
                (not a refund; you keep training at no charge until you pass). Just want the drill
                bank? Practice is ${PRICES_CAD.PRACTICE_MONTHLY}/mo, optional, cancel anytime.
              </p>
            </div>
          </div>
          <div className="order-3 lg:col-start-1 lg:row-start-2">
            <Button asChild size="lg" className="w-full focus-visible:ring-offset-iron sm:w-auto">
              <Link href="/onboarding">Start free</Link>
            </Button>
            <p className="mt-3 font-mono text-xs text-on-iron-muted">
              Your first lesson is free. No card required.
            </p>
          </div>
        </Container>
        {/* Decorative nod to the 65% pass line — never labeled. */}
        <div aria-hidden className="h-[3px] bg-iron-700">
          <div className="h-full w-[65%] bg-accent-bright" />
        </div>
      </section>

      {/* 2 — The plan ladder FIRST (founder): lead with the path, then justify price. */}
      <Container as="section" className="py-16 sm:py-20">
        <SectionHeading
          eyebrow="Choose your path"
          title="Pay for the paper, the class, or the whole ladder."
          className="mx-auto"
        />
        {/* The ladder assembles — the highlighted plan lands LAST (+0.12s
            machined delay): two plates seat, then the recommended one settles. */}
        <RevealGroup variant="plate" count={3} className="mt-10 grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
          {fullPlatform.map((plan) => (
            <Reveal key={plan.id} variant="plate" featured={plan.highlighted} className="min-w-0">
              <PlanCard plan={plan} />
            </Reveal>
          ))}
        </RevealGroup>

        {/* (The 5-tile per-class price strip was cut in the round-2 panel pass: the
            canonical table under the H1 already answers "your class, your price"
            for everything actually sold, and the strip's tilde coming-soon figures
            were mistakable for live prices. The 2nd/1st/5th roadmap lives in the
            FAQ and the catalog.) */}

        {/* Trust reassurance — no dark patterns. Scoped to the ladder just shown
            (Free / Paper Pass / Class Pass), which are all one-time or free — the
            "cancel anytime" line belongs on the Practice Subscription card below,
            not here, where it would contradict this ladder's own "no monthly
            clock" pitch. */}
        {/* ONE coherent block: on mobile the rows stack LEFT-ALIGNED on a shared
            edge (w-fit + mx-auto centers the block itself) — three centered rows
            of different widths plus a stray styled-differently CAD line read as
            misaligned. CAD joins the list as a fourth item with a matching icon;
            desktop keeps the single wrapping centered row. */}
        {/* Trust badges — the icons carry the competence cue in trust teal (a
            calm credibility signal, distinct from the forge accent and from any
            status colour); the labels stay muted so this reads as reassurance,
            not a repaint. */}
        <div className="mx-auto mt-10 flex w-fit flex-col items-start gap-y-2.5 text-label text-text-muted sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6 sm:gap-y-2">
          <span className="flex items-center gap-1.5">
            <Lock aria-hidden className="size-4 shrink-0 text-trust" /> Secure checkout via Stripe
          </span>
          <span className="flex items-center gap-1.5">
            <Check aria-hidden className="size-4 shrink-0 text-trust" /> Transparent total — no hidden fees
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-trust" /> Access until you pass — no
            monthly clock
          </span>
          {/* Stated once, globally — every price on this page is CAD, so no
              individual price needs its own currency tag. */}
          <span className="flex items-center gap-1.5">
            <Banknote aria-hidden className="size-4 shrink-0 text-trust" /> All prices in CAD
          </span>
        </div>
        {/* Audit provenance one click from the ladder — the buyer deciding on
            $399 shouldn't have to hunt for how the bank is verified. */}
        <p className="mt-6 text-center">
          <Link
            href="/science#verification"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-accent underline underline-offset-4"
          >
            How every question is verified →
          </Link>
        </p>
      </Container>

      {/* P3 — THE OBJECTION BAND (iron): a subscription prices the month; a
          Pass prices the outcome. Zero primaries on this screen — the ladder
          above and the close below own the actions. */}
      <section className="bg-iron text-on-iron">
        <Container className="py-16 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
            <Reveal standalone variant="engrave">
              <IronEyebrow>Seen exam prep for $19 a month?</IronEyebrow>
              <p className="mt-5 max-w-[24ch] font-serif text-[26px] font-semibold leading-[1.15] tracking-tight text-on-iron sm:text-[32px] [text-wrap:balance]">
                A subscription prices the month.{' '}
                <em className="not-italic text-accent-bright">A Pass prices the outcome.</em>
              </p>
              <p className="mt-4 max-w-[48ch] text-[15px] leading-relaxed text-on-iron-muted">
                Monthly billing isn&rsquo;t the villain — we sell two honest ones below, for
                engineers who&rsquo;d rather rent. Renting just shouldn&rsquo;t be the only way
                you&rsquo;re allowed to study.
              </p>
              {/* Substantiation, not just assertion: the guarantee's plain-English
                  mechanics live in the Terms. */}
              <Link
                href="/terms"
                className="mt-4 inline-flex min-h-[44px] w-fit items-center rounded-sm font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright"
              >
                The guarantee, in plain terms →
              </Link>
            </Reveal>
            {/* The engraved check-ledger. */}
            <Reveal standalone variant="iron">
              <ul className="divide-y divide-on-iron/10 rounded-xl border border-on-iron/15 bg-on-iron/5">
                <li className="flex items-start gap-3 p-5">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="text-[14px] leading-relaxed text-on-iron-muted">
                    Monthly prep stays cheap only if you pass fast. Shift work, overtime, a moved
                    exam date — the meter runs through all of it, and &ldquo;launch pricing&rdquo;
                    rarely stays launch pricing.
                  </span>
                </li>
                <li className="flex items-start gap-3 p-5">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="text-[14px] leading-relaxed text-on-iron-muted">
                    The day a subscription stops, everything you built disappears — the bank, the
                    reviews, your progress. A Pass has no meter: one payment, yours until you pass.
                  </span>
                </li>
                <li className="flex items-start gap-3 p-5">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="text-[14px] leading-relaxed text-on-iron-muted">
                    Even the worst case is covered: fail the exam, show us the result, and we reopen
                    your full access free. You never pay to fail. (ABSA&rsquo;s re-write fee alone is
                    ${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} per paper.)
                  </span>
                </li>
              </ul>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* (The standalone "value anchor" card was cut in the round-2 panel pass:
          the same cost math already lives in the canonical table's footnote and
          the objection card above — the judges' finding was "state each argument
          once, perfectly," and the mobile page ran ~15,000px.) */}

      {/* 4 — The monthly subscriptions: Practice (drill only) and All-Access
          (rent everything). Both without the pass guarantee — that stays
          exclusive to the Passes above, which is what keeps them the hero. */}
      <Container as="section" className="py-16 sm:py-20">
        <Reveal standalone variant="engrave" className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
          <Eyebrow>Prefer monthly?</Eyebrow>
          <h2 className="font-serif text-display-2 font-semibold leading-tight text-text">
            Rent it monthly instead
          </h2>
          <p className="max-w-prose text-body text-text-secondary">
            Already have your materials and just want the audited bank —{' '}
            {formatCount(CONTENT_FACTS.questionCount)} original questions with the{' '}
            {CONTENT_FACTS.examSimQuestions}-question simulator and elaborated feedback on every
            wrong answer? That&apos;s Practice. Want everything — every lesson of every class, the
            Chief, the whole room — month to month? That&apos;s All-Access. Both cancel anytime;
            the access-until-you-pass guarantee stays exclusive to the Passes above.
          </p>
        </Reveal>
        <RevealGroup variant="plate" count={2} className="mx-auto mt-10 grid max-w-3xl items-stretch gap-5 sm:grid-cols-2">
          <Reveal variant="plate" className="min-w-0">
            <PlanCard plan={practice} />
          </Reveal>
          <Reveal variant="plate" className="min-w-0">
            <PlanCard plan={allAccess} />
          </Reveal>
        </RevealGroup>
      </Container>

      <Divider />

      {/* 5 — Teams: a quiet horizontal plate (a different buyer, never a shout). */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="plate">
          <Card padding="lg" className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex max-w-xl flex-col gap-1.5">
              <Eyebrow>For plants &amp; employers</Eyebrow>
              <h2 className="font-serif text-card-h3 font-semibold text-text">{teams.name}</h2>
              <p className="text-body text-text-secondary">
                {teams.tagline} Volume pricing, centralized billing, and team progress reporting.
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="mailto:teams@powerengacademy.com?subject=Corporate%20seats">{teams.cta}</Link>
            </Button>
          </Card>
        </Reveal>
      </Container>

      {/* P6 — FINAL CLOSE: an iron band, ONE action, the taught numbers
          restated as the band's machined footer strip. */}
      <section aria-labelledby="close-heading" className="overflow-hidden bg-iron text-on-iron">
        <Container className="flex flex-col items-center py-20 text-center sm:py-24">
          <Reveal standalone variant="engrave" className="flex flex-col items-center">
            <h2
              id="close-heading"
              className="max-w-[20ch] font-serif text-[32px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[40px]"
            >
              Start free. <em className="not-italic text-accent-bright">Earn it.</em>
            </h2>
            <p className="mt-4 max-w-prose text-sub text-on-iron-muted">
              Take the first lesson and watch your readiness number appear — before you pay a cent. If
              it doesn&rsquo;t move, you&rsquo;ve spent nothing.
            </p>
            <Button asChild size="lg" className="mt-8 w-full max-w-sm focus-visible:ring-offset-iron sm:w-auto">
              <Link href="/onboarding">Start free</Link>
            </Button>
            <p className="mt-6 max-w-prose text-[14px] text-on-iron-muted">
              {SITE.notAffiliatedDisclaimer}
            </p>
          </Reveal>
        </Container>
        {/* The taught numbers, engraved — never a number the page hasn't shown. */}
        <dl className="grid grid-cols-1 border-t border-on-iron/15 bg-iron-800 max-sm:[&>*+*]:border-t max-sm:[&>*+*]:border-on-iron/10 sm:grid-cols-3 sm:[&>*+*]:border-l sm:[&>*+*]:border-on-iron/10">
          <div className="px-6 py-3.5">
            <dt className="sr-only">4th-class paper · one-time</dt>
            <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
              4th-class paper · one-time{' '}
              <span className="font-semibold normal-case tracking-normal text-on-iron">${paper4th}</span>
            </dd>
          </div>
          <div className="px-6 py-3.5">
            <dt className="sr-only">Access until you pass</dt>
            <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
              Access until you pass{' '}
              <span className="font-semibold normal-case tracking-normal text-on-iron">∞</span>
            </dd>
          </div>
          <div className="px-6 py-3.5">
            <dt className="sr-only">To start — no card</dt>
            <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
              To start — no card{' '}
              <span className="font-semibold normal-case tracking-normal text-on-iron">$0</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

/** Control-band eyebrow grammar — red tick + engraved mono, for iron bands. */
function IronEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
      <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
      {children}
    </p>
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
