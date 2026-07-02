import Link from 'next/link';
import type { Metadata } from 'next';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  Container,
  Eyebrow,
  SectionHeading,
  Stat,
} from '@/components/ui';
import { CounterRoll, HeroEntrance, HeroGauge, Reveal, RevealGroup, StampReveal } from '@/components/marketing';
import { HeroVideoBackground } from '@/components/marketing/hero-video-background';
import { HomeSampleQuestion } from '@/components/marketing/home-sample-question';
import { CONTENT_FACTS, PRICES_CAD, PRICE_KEYS, SITE, formatCount } from '@/contracts';
import {
  JsonLd,
  LANDING_FAQ,
  absoluteUrl,
  faqPageJsonLd,
  organizationJsonLd,
  websiteJsonLd,
} from '@/modules/marketing';
import {
  EXTERNAL_REFERENCE_FEES,
  INCUMBENT_PRICE_PER_PAPER_CAD,
  INCUMBENT_THIRD_CLASS_CAD,
  paperPassPrice,
} from '@/modules/payments/pricing';
import { CheckoutButton } from '@/modules/payments/components/checkout-button';
import { EmailCaptureForm } from '@/modules/marketing/email-capture-form';

export const metadata: Metadata = {
  // absolute: this IS the brand title, so suppress the "· Power Eng Academy"
  // template that would otherwise double the brand on the homepage.
  title: { absolute: `${SITE.name} — ${SITE.tagline}` },
  description:
    'Guided, SOPEEC-aligned power-engineering exam prep that adapts to you — from your first 5th-class certificate toward chief engineer. Own the paper you are writing and keep access until you pass. Start free.',
  alternates: { canonical: absoluteUrl('/') },
  openGraph: {
    title: `${SITE.name} — ${SITE.tagline}`,
    description:
      'Guided, SOPEEC-aligned instruction that adapts to you — for less than competing prep charges per paper. Own the paper you are writing; keep access until you pass. Start free.',
    url: absoluteUrl('/'),
    siteName: SITE.name,
    type: 'website',
  },
};

const LADDER = [
  {
    tier: 'Free',
    price: '$0',
    cadence: 'no card',
    blurb: 'Your first full lesson and the placement diagnostic — see the standard for yourself.',
    cta: 'Start free',
    href: '/onboarding',
    priceKey: null,
    featured: false,
  },
  {
    tier: 'Practice',
    price: `$${PRICES_CAD.PRACTICE_MONTHLY}/mo`,
    cadence: 'the bank + simulator',
    blurb: `Just want to drill? The full audited question bank for the paper you're writing, plus the 100-question exam simulator. Switch papers anytime for $${PRICES_CAD.PRACTICE_PAPER_SWITCH}.`,
    cta: 'Start practising',
    // Per-paper subscription: route to the picker (/subscribe), never a paperless checkout.
    href: '/subscribe',
    priceKey: null,
    featured: false,
  },
  {
    tier: 'Paper Pass',
    price: `From $${paperPassPrice('4th')}`,
    cadence: 'one-time · until you pass',
    blurb:
      "The paper you're writing — every lesson, the full audited bank, the open-book exam simulator, and your tutor. One payment, no monthly clock — and if you fail the sitting, your access reopens free.",
    // Highest-intent click → straight into the paper picker (no extra /pricing hop).
    cta: 'Choose your paper',
    href: '/onboarding',
    priceKey: null,
    featured: true,
  },
] as const;

export default function HomePage() {
  return (
    <div className="contents">
      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), faqPageJsonLd(LANDING_FAQ)]} />

      {/* Hero — the background video is the star. A DIRECTIONAL cast-iron scrim keeps the
          footage bold on the right while the copy on the left stays crisp (dark-left ->
          clear-right); a bottom vignette anchors the lower copy + buttons; and the copy
          carries a soft text-shadow (in HeroEntrance) so nothing washes out on bright frames. */}
      <section className="relative min-h-[86vh] overflow-hidden bg-iron">
        {/* Video = desktop texture only. On mobile it sat 90% hidden behind the
            old hero card and only cost contrast — the fold rebuild puts copy
            directly on solid cast-iron there (maximum figure-ground, faster LCP);
            the founder's plant footage keeps its full presence on desktop. */}
        <div aria-hidden="true" className="absolute inset-0 hidden sm:block">
          <HeroVideoBackground src="/PEP.Mainpage.BGVideo.mp4" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[rgba(26,22,17,0.94)] via-[rgba(26,22,17,0.74)] to-[rgba(26,22,17,0.20)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[rgba(26,22,17,0.82)] via-transparent to-[rgba(26,22,17,0.15)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-24 h-[55vh] w-[55vh] rounded-full bg-[rgba(194,65,12,0.16)] blur-[140px]"
        />
        {/* Mobile texture: the fold rebuild dropped the video below sm (contrast),
            but flat iron read "weaker punch" to the judges — the static poster at
            low opacity gives plant texture back without costing legibility. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url('/hero-poster.jpg')] bg-cover bg-center opacity-25 sm:hidden"
        />
        <div className="relative mx-auto flex min-h-[86vh] max-w-content items-center px-5">
          <div className="grid w-full items-center gap-10 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <HeroEntrance />
            {/* lg:scale bump — the 200px dial read illegible-at-a-glance on a
                1440px band (blind-panel finding); the centered grid cell has the
                headroom, so a transform is safe (no layout shift). */}
            <div className="flex justify-center lg:block lg:scale-[1.18] lg:[transform-origin:center]">
              <HeroGauge />
            </div>
          </div>
        </div>
      </section>

      {/* NARRATIVE SPINE, position 2 — PROOF BY DEMONSTRATION. The hero makes the
          promise; the very next thing the visitor touches is the product proving
          it (the hero's own secondary CTA lands here). Show before tell. */}
      <Container as="section" id="sample" className="scroll-mt-24 py-14 sm:py-16">
        <Reveal standalone variant="engrave" className="mx-auto mb-8 flex max-w-2xl flex-col items-center gap-3 text-center">
          <Eyebrow>Feel it yourself</Eyebrow>
          <h2 className="max-w-xl font-serif text-display-2 font-semibold leading-tight text-text">
            One question. Get it wrong on purpose.
          </h2>
          <p className="max-w-prose text-body text-text-secondary">
            Every question here teaches — pick the answer you&apos;d guess and watch what happens.
          </p>
        </Reveal>
        <Reveal standalone variant="plate">
          <HomeSampleQuestion />
        </Reveal>
      </Container>

      {/* Position 3 — DIFFERENTIATION: name what they just felt. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave" className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          <Eyebrow>Why this isn&apos;t a quiz site</Eyebrow>
          <h2 className="max-w-2xl font-serif text-display-2 font-semibold leading-tight text-text">
            Everyone else hands you a question bank. We built you a teacher.
          </h2>
          <p className="max-w-prose text-body-lg text-text-secondary">
            A question bank tests what you already know and leaves you to close the gaps alone. The
            Chief teaches — it reads every answer, finds the weak spot behind it, and rebuilds it
            with the learning science no one in this trade ever shipped. Then it tells you, honestly,
            when you&apos;re ready. One payment, yours until you pass — we only win when you do.
          </p>
        </Reveal>
        {/* The Academy way plate is second in DOM order — heat lands last. */}
        <RevealGroup variant="plate" count={2} className="mx-auto mt-12 grid max-w-3xl gap-5 sm:grid-cols-2">
          <Reveal variant="plate" className="h-full">
            <Card padding="lg" className="flex h-full flex-col gap-4">
              <span className="font-mono text-label uppercase tracking-label text-text-muted">
                The old way — and the rented one
              </span>
              <ul className="flex flex-col gap-2.5 text-body text-text-secondary">
                <li>$600+ a paper for a textbook that can&apos;t tell you&apos;re lost</li>
                <li>The same pages for everyone — whether you ace it or fail it</li>
                {/* Sharpened (judgment): the jab targets renting as your ONLY way in —
                    not monthly billing per se — so it can't backfire against our own
                    optional Practice subscription two screens below. */}
                <li>Or your only option is a rental — upgrade-walls on the tools you need, gone the day you stop paying</li>
                <li>No one to ask at 11 p.m. before a 6 a.m. shift</li>
              </ul>
            </Card>
          </Reveal>
          <Reveal variant="plate" className="h-full">
            <Card variant="feature" padding="lg" className="flex h-full flex-col gap-4 ring-1 ring-accent">
              {/* "A new genre" was agency self-praise (round-2 copy finding) —
                  off-register against the plain-talk voice the trust strategy
                  depends on. */}
              <span className="font-mono text-label uppercase tracking-label text-accent">
                The Academy way
              </span>
              <ul className="flex flex-col gap-2.5 text-body text-text-secondary">
                <li>An instructor that adapts every question to your exact weak spots</li>
                <li>Spaced repetition + active recall — engineered to hold to exam day</li>
                <li>A readiness engine that tells you, honestly, when you&apos;re ready to sit</li>
                <li>Your tutor on call, and access until you pass — one payment, no second bill</li>
              </ul>
            </Card>
          </Reveal>
        </RevealGroup>
      </Container>

      {/* (The standalone money-fact stat band that sat here was cut in the round-2
          panel pass: it was the second of FOUR near-identical 3-stat strips on
          this page, restating cost math the unified money story below already
          carries — a signature element decaying into a tic.) */}
      <Hairline />

      {/* Position 5 — THE JOURNEY. (The old standalone "method" principle grid is
          gone from home: it duplicated /science's METHODS nearly card-for-card —
          two explainer sections doing one job. The journey keeps a link out for
          readers who want the pedagogy.) */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave">
          <SectionHeading
            align="center"
            eyebrow="How it works"
            title="Four steps from first question to exam day"
            className="mx-auto"
          />
        </Reveal>
        <RevealGroup variant="plate" count={4} className="mx-auto mt-12 grid max-w-4xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Pick your paper',
              body: 'Choose the exact SOPEEC paper you’re writing and take the free placement — no card.',
            },
            {
              step: '02',
              title: 'Study your path',
              body: 'The Chief teaches objective by objective, finds your weak spots, and drills them until they hold.',
            },
            {
              step: '03',
              title: 'Prove it under the clock',
              body: 'Timed mocks at the real exam weightings — open code book, no feedback until you submit.',
            },
            {
              step: '04',
              title: 'Sit with confidence',
              body: 'When your needle clears the line, you’re ready. If the exam disagrees, your access reopens free.',
            },
          ].map((s) => (
            <Reveal key={s.step} variant="plate" className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-2.5">
                <span className="font-mono text-readout font-bold text-accent">{s.step}</span>
                <h3 className="font-serif text-card-h3 font-semibold text-text">{s.title}</h3>
                <p className="text-body-sm text-text-secondary">{s.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
        <Reveal standalone variant="engrave" className="mt-8 text-center">
          <Link
            href="/science"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-accent underline underline-offset-4"
          >
            The science behind every step →
          </Link>
        </Reveal>
      </Container>

      <Hairline />

      {/* Platform proof — moved ABOVE the money story (authority-then-commitment):
          the audit proof and the "Guaranteed." risk reversal must precede the
          $399 ask, not trail it. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave">
          <SectionHeading
            align="center"
            eyebrow="Built to get you through"
            title="Rigorous preparation, honest results"
            sub="Every question original and written to the real SOPEEC syllabus. Every answer key audited through a documented audit-and-remediation pipeline — every flagged item corrected and logged before it could reach you."
            className="mx-auto"
          />
        </Reveal>
        {/* A serif "Guaranteed." — NOT a giant green "100%": the numeral styled as
            a stat scanned as a too-good-to-be-true pass-rate claim (round-2 skeptic
            finding), the one element that tripped alarms on an otherwise honest
            page. The promise reads as a promise, with its condition attached. */}
        <div className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-1.5 text-center">
          {/* The ONE stamp on the site — it descends, compresses, settles dead;
              the condition engraves in underneath a beat later. */}
          <StampReveal>
            <span className="font-serif text-display-1 font-semibold leading-none text-success-text">
              Guaranteed.
            </span>
          </StampReveal>
          <Reveal standalone variant="engrave">
            <span className="block max-w-sm text-[15px] text-text-secondary">
              Complete the program and you pass — or you keep training free until you do. Fail the
              sitting, show us the result, and your access reopens free.
            </span>
          </Reveal>
        </div>
        {/* The two COUNTS roll up on first view (CounterRoll); "Audited" is
            a claim, not a count — it stays static. */}
        <RevealGroup variant="plate" count={3} className="mx-auto mt-10 grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            {
              // No format prop: functions can't cross the server→client boundary;
              // CounterRoll's default IS formatCount (en-CA separators).
              value: <CounterRoll value={CONTENT_FACTS.questionCount} />,
              label: 'Original questions, every answer key audited',
              tone: 'default' as const,
            },
            {
              value: 'Audited',
              label: 'Every correction logged, not buried',
              tone: 'success' as const,
            },
            {
              value: <CounterRoll value={CONTENT_FACTS.lessonCount} />,
              label: 'Guided lessons',
              tone: 'default' as const,
            },
          ].map((s) => (
            <Reveal key={s.label} variant="plate">
              <Card padding="lg" className="flex h-full items-center justify-center">
                <Stat value={s.value} label={s.label} tone={s.tone} align="center" />
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      {/* Free, ungated tooling — reciprocity proof that we give before we ask,
          placed right before the money anchor. */}
      <Container as="section" className="py-6 sm:py-8">
        <Reveal standalone variant="plate">
          <Card padding="lg" className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex max-w-xl flex-col gap-1.5">
              <span className="font-mono text-label uppercase tracking-label text-accent">Free · no signup</span>
              <h3 className="font-serif text-card-h3 font-semibold text-text">
                The Instrument Bench — steam tables and formulas, open to every engineer.
              </h3>
              <p className="text-body text-text-secondary">
                Use it tonight, bookmark it for shift. No account, no catch — it&apos;s the standard
                everything here is built to.
              </p>
            </div>
            <Button asChild variant="ghost" size="lg">
              <Link href="/tools">Open the Bench</Link>
            </Button>
          </Card>
        </Reveal>
      </Container>

      <Hairline />

      {/* Position 6 — THE MONEY STORY, one section, one scan (was two: a dense
          display-type "honest math" paragraph the blind panel flagged as
          wall-of-shouting, then a separate ladder). Now: comparison stats →
          guarantee line → the three ways in — the $2,400 anchor sits directly
          above the $399 ask. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave">
          <SectionHeading
            align="center"
            eyebrow="The honest math"
            title="A clear path from your first question to chief engineer"
            className="mx-auto"
          />
        </Reveal>
        {/* Incumbent anchors render STATIC (an anchor must read as fact, not
            theater); the accent "here" plate is last in DOM — heat lands last. */}
        <RevealGroup variant="plate" count={3} className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            {
              value: `$${INCUMBENT_PRICE_PER_PAPER_CAD}+`,
              label: 'Per paper elsewhere — practice exams and a textbook, no teaching',
              tone: 'default' as const,
            },
            {
              value: `$${INCUMBENT_THIRD_CLASS_CAD.toLocaleString()}`,
              label: 'A full 3rd Class in those materials',
              tone: 'default' as const,
            },
            {
              value: `$${PRICES_CAD.LEVEL_PASS['3rd'].toLocaleString()}`,
              label: 'The whole 3rd Class here — guided, adaptive, yours until you pass',
              tone: 'live' as const,
            },
          ].map((s) => (
            <Reveal key={s.label} variant="plate">
              <Card padding="lg" className="flex h-full items-center justify-center">
                <Stat value={s.value} label={s.label} tone={s.tone} align="center" />
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
        <Reveal standalone variant="engrave" className="mx-auto mt-6 max-w-2xl text-center">
          <p className="text-body text-text-secondary">
            And miss the 65% pass mark by a point? ABSA charges $
            {EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} to rewrite and the next
            sitting is months away. Here, one payment keeps your access until you pass — we never
            charge you to fail.
          </p>
        </Reveal>
        {/* Featured plate lands last (+0.12s machined delay) — the recommended
            way in is the final settle of the ladder assembly. */}
        <RevealGroup variant="plate" count={3} className="mx-auto mt-12 grid max-w-4xl gap-5 sm:grid-cols-3">
          {LADDER.map((tier) => (
            <Reveal key={tier.tier} variant="plate" featured={tier.featured} className="h-full">
              <Card
                variant={tier.featured ? 'feature' : 'default'}
                padding="lg"
                className="flex h-full flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-card-h3 font-semibold text-text">{tier.tier}</h3>
                  {tier.featured && (
                    <Badge tone="live" mono>
                      RECOMMENDED
                    </Badge>
                  )}
                </div>
                <p className="font-mono text-readout font-bold text-accent">
                  {tier.price}
                  <span className="ml-1 text-label font-normal text-text-muted">{tier.cadence}</span>
                </p>
                <p className="flex-1 text-body text-text-secondary">{tier.blurb}</p>
                {tier.priceKey ? (
                  <CheckoutButton priceKey={tier.priceKey} label={tier.cta} highlighted={tier.featured} />
                ) : (
                  <Button asChild variant={tier.featured ? 'primary' : 'ghost'} fullWidth>
                    <Link href={tier.href}>{tier.cta}</Link>
                  </Button>
                )}
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
        <Reveal standalone variant="engrave" className="mt-8 text-center">
          {/* Short label: the longer "— every number, in CAD" suffix exceeded
              375px inside a whitespace-nowrap button, widening the page into a
              horizontal scroll (founder report). CAD is stated on /pricing. */}
          <Button asChild size="lg" variant="ghost">
            <Link href="/pricing">See transparent pricing</Link>
          </Button>
        </Reveal>
      </Container>

      <Hairline />

      {/* FAQ — objection handling, also emitted as FAQPage JSON-LD at the top. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave">
          <SectionHeading
            align="center"
            eyebrow="Questions"
            title="Straight answers, before you start"
            className="mx-auto"
          />
        </Reveal>
        {/* Objections rule into the book top→bottom — a ledger, not a pile. */}
        <RevealGroup variant="ledger" className="mx-auto mt-10 max-w-2xl">
          <Accordion type="single" collapsible className="flex flex-col gap-2">
            {LANDING_FAQ.map((item, i) => (
              <Reveal key={i} variant="ledger">
                <AccordionItem value={`faq-${i}`}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              </Reveal>
            ))}
          </Accordion>
        </RevealGroup>
      </Container>

      <Hairline />

      {/* Product-first closing CTA — the dominant action; the newsletter below is secondary. */}
      <Container as="section" className="pt-20 sm:pt-24">
        <Reveal standalone variant="plate">
          <Card variant="feature" padding="lg" className="flex flex-col items-center gap-5 text-center">
            <h2 className="max-w-2xl font-serif text-display-2 font-semibold leading-tight text-text">
              Take the first lesson free — and feel the difference.
            </h2>
            <p className="max-w-prose text-body text-text-secondary">
              One full lesson and your placement diagnostic. No card required.
            </p>
            <Button asChild size="lg">
              <Link href="/onboarding">Take the first lesson free</Link>
            </Button>
            {/* Trust adjacency (0.4): the final ask keeps a trust surface in its
                own viewport; the email form below leans on the Footer's copy. */}
            <p className="text-[14px] text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
          </Card>
        </Reveal>
      </Container>

      {/* Email capture — secondary. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave" className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
          <SectionHeading
            align="center"
            eyebrow="Study with intent"
            title="Exam guidance, in your inbox"
            sub="Short, practical instruction on passing your next paper. No noise — leave anytime."
            className="mx-auto"
          />
          <EmailCaptureForm source="landing-footer" ctaLabel="Subscribe" className="w-full" />
        </Reveal>
      </Container>
    </div>
  );
}

/** A crisp 1px divider between sections — the calm structural device of the page. */
function Hairline() {
  return (
    <div className="mx-auto max-w-content px-5">
      <hr className="border-border" />
    </div>
  );
}
