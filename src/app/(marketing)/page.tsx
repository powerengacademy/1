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
import { Factory, FlaskConical, GraduationCap, ShieldCheck } from 'lucide-react';
import { HeroEntrance, HeroGauge, Reveal, RevealGroup } from '@/components/marketing';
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

const PRINCIPLES = [
  {
    icon: GraduationCap,
    title: 'Instruction, not a quiz',
    body: 'One focused question at a time, worked examples, and feedback that meets exactly what you got wrong — the way a master chief engineer teaches on the floor.',
  },
  {
    icon: FlaskConical,
    title: 'Built on learning science',
    body: 'Retrieval practice, spaced repetition, and interleaving are built into the method, so what you study holds until exam day — not just until tonight.',
  },
  {
    icon: Factory,
    title: 'Anchored to the plant floor',
    body: 'Every concept ties to the gauge you will watch, the alarm you will chase, and the consequence if it is ignored. Knowledge you can stand on.',
  },
  {
    icon: ShieldCheck,
    title: 'SOPEEC-aligned, honestly independent',
    body: SITE.notAffiliatedDisclaimer,
  },
] as const;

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
        <HeroVideoBackground src="/PEP.Mainpage.BGVideo.mp4" />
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
        <div className="relative mx-auto flex min-h-[86vh] max-w-content items-center px-5">
          <div className="grid w-full items-center gap-10 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <HeroEntrance />
            <div className="flex justify-center lg:block">
              <HeroGauge />
            </div>
          </div>
        </div>
      </section>

      {/* A new genre of learning — the reframed "why we're different". Leads the
          page (the price ladder used to sit here, demanding a 3-way pricing
          decision before any value was built — it now follows the honest-math
          anchor below, where the incumbent price immediately precedes our ask). */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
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
        <RevealGroup className="mx-auto mt-12 grid max-w-3xl gap-5 sm:grid-cols-2">
          <Reveal className="h-full">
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
          <Reveal className="h-full">
            <Card variant="feature" padding="lg" className="flex h-full flex-col gap-4 ring-1 ring-accent">
              <span className="font-mono text-label uppercase tracking-label text-accent">
                A new genre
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

      {/* PROVE the claim just made — interactively. The section above says "we
          built you a teacher"; this hands the visitor one real interaction that
          demonstrates it: tap a wrong answer and get taught WHY that exact choice
          is a trap. Show-don't-tell — the one thing a static competitor demo
          can't copy is per-distractor teaching. */}
      <Container as="section" id="sample" className="scroll-mt-24 py-14 sm:py-16">
        <Reveal standalone className="mx-auto mb-8 flex max-w-2xl flex-col items-center gap-3 text-center">
          <Eyebrow>Feel it yourself</Eyebrow>
          <h2 className="max-w-xl font-serif text-display-2 font-semibold leading-tight text-text">
            One question. Get it wrong on purpose.
          </h2>
          <p className="max-w-prose text-body text-text-secondary">
            Every question here teaches — pick the answer you&apos;d guess and watch what happens.
          </p>
        </Reveal>
        <Reveal standalone>
          <HomeSampleQuestion />
        </Reveal>
      </Container>

      {/* Proof section — 3 stat cards */}
      <Container as="section" className="py-6 sm:py-8">
        <RevealGroup className="mx-auto grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            { value: `$${(INCUMBENT_THIRD_CLASS_CAD - PRICES_CAD.LEVEL_PASS['3rd']).toLocaleString()}`, label: 'Saved vs competing 3rd-Class prep — with the teaching included', tone: 'live' as const },
            { value: `$${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)}`, label: "ABSA's fee to rewrite one paper. Fail here and your access reopens free", tone: 'live' as const },
            { value: '$0', label: 'To start — first full lesson and placement diagnostic, no card', tone: 'live' as const },
          ].map((s) => (
            <Reveal key={s.label}>
              <Card padding="lg" className="flex h-full items-center justify-center">
                <Stat value={s.value} label={s.label} tone={s.tone} align="center" />
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      <Hairline />

      {/* The method. */}
      <Container as="section" id="method" className="py-20 sm:py-24">
        <SectionHeading
          eyebrow="The method"
          title="How engineers are actually made"
          sub="Not another question bank — an academy with a point of view about how engineers are made."
        />
        <RevealGroup className="mt-14 grid gap-5 sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <Reveal key={p.title}>
              <Card padding="lg" className="flex h-full flex-col gap-3">
                {/* Real icon, not a bare dash — the dash read as an unfinished
                    placeholder next to any competitor's icon grid. */}
                <span
                  aria-hidden
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent"
                >
                  <p.icon size={20} strokeWidth={1.75} />
                </span>
                <h3 className="font-serif text-card-h3 font-semibold text-text">{p.title}</h3>
                <p className="text-body text-text-secondary">{p.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      <Hairline />

      {/* How it works — the 4-step journey, so the whole model is graspable in one
          scan before any price appears (comprehension precedes conversion). */}
      <Container as="section" className="py-20 sm:py-24">
        <SectionHeading
          align="center"
          eyebrow="How it works"
          title="Four steps from first question to exam day"
          className="mx-auto"
        />
        <RevealGroup className="mx-auto mt-12 grid max-w-4xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
            <Reveal key={s.step} className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-2.5">
                <span className="font-mono text-readout font-bold text-accent">{s.step}</span>
                <h3 className="font-serif text-card-h3 font-semibold text-text">{s.title}</h3>
                <p className="text-body-sm text-text-secondary">{s.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      {/* Free, ungated tooling — reciprocity proof that we give before we ask,
          placed right before the money anchor. */}
      <Container as="section" className="py-6 sm:py-8">
        <Reveal standalone>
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

      {/* The honest math — anchor vs competing prep providers (~$600+/paper for
          practice exams + a textbook, no teaching). Figures from the pricing module. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone>
          <Card variant="feature" padding="lg" className="flex flex-col items-center gap-6 text-center">
            <Eyebrow>The honest math</Eyebrow>
            <p className="max-w-3xl font-serif text-display-2 font-semibold leading-tight text-text">
              Competing courses charge upward of ${INCUMBENT_PRICE_PER_PAPER_CAD} a paper for practice
              exams and a textbook — about{' '}
              <span className="text-accent">${INCUMBENT_THIRD_CLASS_CAD.toLocaleString()}</span> for a
              full 3rd Class, with no teaching. Here it is a one-time{' '}
              <span className="text-accent">${PRICES_CAD.LEVEL_PASS['3rd'].toLocaleString()}</span> of
              guided, adaptive instruction — and you keep access until you pass.
            </p>
            <p className="max-w-prose text-body text-text-secondary">
              And miss the 65% pass mark by a point? ABSA charges $
              {EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} to rewrite, and the wait
              for the next sitting is months. Here, one payment keeps your access until you pass — we
              never charge you to fail.
            </p>
            <Button asChild size="lg" variant="ghost">
              <Link href="/pricing">See transparent pricing</Link>
            </Button>
          </Card>
        </Reveal>
      </Container>

      <Hairline />

      {/* The three ways in — deliberately AFTER differentiation + the honest-math
          anchor: the visitor has just seen the $2,400 incumbent figure when the
          $399 ask lands, and no pricing decision was demanded before value was
          built (anchoring + Hick's). */}
      <Container as="section" className="py-20 sm:py-24">
        <SectionHeading
          align="center"
          eyebrow="Begin free, climb when ready"
          title="A clear path from your first question to chief engineer"
          className="mx-auto"
        />
        <RevealGroup className="mx-auto mt-14 grid max-w-4xl gap-5 sm:grid-cols-3">
          {LADDER.map((tier) => (
            <Reveal key={tier.tier} className="h-full">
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
      </Container>

      <Hairline />

      {/* Platform proof points */}
      <Container as="section" className="py-20 sm:py-24">
        <SectionHeading
          align="center"
          eyebrow="Built to get you through"
          title="Rigorous preparation, honest results"
          sub="Every question independently audited by a third party. Every lesson written to the real SOPEEC syllabus. The whole bank signed off by a 1st-class chief power engineer — the highest ticket in the trade."
          className="mx-auto"
        />
        <Reveal standalone className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-1.5 text-center">
          <span className="font-mono text-big-stat font-bold leading-none text-success">100%</span>
          <span className="font-sans text-micro uppercase tracking-wide text-text-secondary">
            Pass guarantee
          </span>
          {/* Framed as the guarantee (a defensible promise), not an unqualified empirical
              stat. The condition is part of the claim and stays visible with it. */}
          <span className="max-w-sm text-[14px] text-text-secondary">
            Complete the program and you pass — guaranteed, or keep training free until you do.
          </span>
        </Reveal>
        <RevealGroup className="mx-auto mt-10 grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            {
              value: formatCount(CONTENT_FACTS.questionCount),
              label: 'Original questions, every one independently audited',
              tone: 'default' as const,
            },
            {
              value: 'Independent',
              label: 'Third-party answer-key audit',
              tone: 'success' as const,
            },
            {
              value: formatCount(CONTENT_FACTS.lessonCount),
              label: 'Guided lessons',
              tone: 'default' as const,
            },
          ].map((s) => (
            <Reveal key={s.label}>
              <Card padding="lg" className="flex h-full items-center justify-center">
                <Stat value={s.value} label={s.label} tone={s.tone} align="center" />
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      <Hairline />

      {/* FAQ — objection handling, also emitted as FAQPage JSON-LD at the top. */}
      <Container as="section" className="py-20 sm:py-24">
        <SectionHeading
          align="center"
          eyebrow="Questions"
          title="Straight answers, before you start"
          className="mx-auto"
        />
        <div className="mx-auto mt-10 max-w-2xl">
          <Accordion type="single" collapsible className="flex flex-col gap-2">
            {LANDING_FAQ.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>{item.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </Container>

      <Hairline />

      {/* Product-first closing CTA — the dominant action; the newsletter below is secondary. */}
      <Container as="section" className="pt-20 sm:pt-24">
        <Reveal standalone>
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
          </Card>
        </Reveal>
      </Container>

      {/* Email capture — secondary. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
          <SectionHeading
            align="center"
            eyebrow="Study with intent"
            title="Exam guidance, in your inbox"
            sub="Short, practical instruction on passing your next paper. No noise — leave anytime."
            className="mx-auto"
          />
          <EmailCaptureForm source="landing-footer" ctaLabel="Subscribe" className="w-full" />
          <p className="text-[14px] text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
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
