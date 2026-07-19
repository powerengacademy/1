import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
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
  GaugeDial,
  SectionHeading,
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
        {/* The founder's plant footage (original full-quality asset) plays on
            BOTH breakpoints. The dark gradients below keep the copy legible.
            Each wrapper's display gate means only the visible instance's
            IntersectionObserver fires, and the idle-load + connection guards in
            the component keep it off the critical path on slow links. */}
        <div aria-hidden="true" className="absolute inset-0 hidden sm:block">
          <HeroVideoBackground mp4="/PEP.Mainpage.BGVideo.mp4" />
        </div>
        <div aria-hidden="true" className="absolute inset-0 sm:hidden">
          <HeroVideoBackground mp4="/PEP.Mainpage.BGVideo.mp4" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[rgba(26,22,17,0.94)] via-[rgba(26,22,17,0.74)] to-[rgba(26,22,17,0.20)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[rgba(26,22,17,0.82)] via-transparent to-[rgba(26,22,17,0.15)]"
        />
        {/* Atmospheric forge bloom — pulled back (0.16 -> 0.10) and kept far
            top-RIGHT (behind the gauge), so it never competes with the primary
            CTA's forge rest-glow bottom-LEFT. The CTA must win the fold by being
            the single dominant forge light source (Von Restorff isolation). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-24 h-[55vh] w-[55vh] rounded-full bg-[rgba(194,65,12,0.10)] blur-[140px]"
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
      {/* THE PROOF BENCH — heading left, the cased instrument right at 1440;
          the interactive card is the screen's only actionable object. */}
      <Container as="section" id="sample" className="scroll-mt-24 py-14 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
          <Reveal standalone variant="engrave" className="flex flex-col gap-3">
            <Eyebrow>Feel it yourself</Eyebrow>
            <h2 className="max-w-[20ch] font-serif text-display-2 font-semibold leading-tight text-text">
              One question. Get it wrong on purpose.
            </h2>
            <p className="max-w-prose text-body text-text-secondary">
              Every question here teaches — pick the answer you&apos;d guess and watch what happens.
            </p>
          </Reveal>
          <Reveal standalone variant="plate" className="min-w-0 lg:justify-self-end">
            <HomeSampleQuestion />
          </Reveal>
        </div>
      </Container>

      {/* Position 3 — DIFFERENTIATION: name what they just felt. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave" className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          <Eyebrow>Why this isn&apos;t a quiz site</Eyebrow>
          <h2 className="max-w-2xl font-serif text-display-2 font-semibold leading-tight text-text">
            Everyone else hands you a question bank. We built you a teacher.
          </h2>
          <p className="max-w-prose text-body-lg text-text-secondary">
            A question bank tests what you already know and leaves you to close the gaps alone —
            and before you trust the lessons bundled with one, ask who audited them. We built a
            guided learning experience on real learning science: an adaptive engine reads every
            answer you give, finds the weak areas behind your misses, and keeps returning to them
            until they hold — with every wrong answer explained: why the right one is right, and
            why yours was the trap. Just want to drill? The Practice subscription is the same
            audited bank with the same engine tracking and reinforcing your weak spots. Either
            way, you actually learn it — and the readiness needle won&apos;t read ready until
            you&apos;ve passed timed mocks at 85%+ under the clock.
          </p>
        </Reveal>
        {/* The Academy way plate is second in DOM order — heat lands last: a
            small IRON plate, the hero's world leaking into paper mid-scroll. */}
        <RevealGroup variant="plate" count={2} className="mx-auto mt-12 grid max-w-4xl gap-5 sm:grid-cols-2">
          <Reveal variant="plate" className="h-full">
            <Card padding="lg" className="flex h-full flex-col gap-4">
              <span className="border-b border-border pb-3 font-mono text-label uppercase tracking-label text-text-muted">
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
            <div className="relative flex h-full flex-col gap-4 overflow-hidden rounded-lg bg-iron p-6 text-on-iron shadow-lg sm:p-8">
              <span className="border-b border-on-iron/15 pb-3 font-mono text-label uppercase tracking-label text-accent-bright">
                The Academy way
              </span>
              <ul className="flex flex-col gap-2.5 text-body text-on-iron-muted">
                <li>An instructor that adapts every question to your exact weak spots</li>
                <li>Spaced repetition + active recall — engineered to hold to exam day</li>
                <li>A readiness engine that only reads ready once you&apos;ve passed timed mocks at 85%+</li>
                <li>Your tutor on call, and access until you pass — one payment, no second bill</li>
              </ul>
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-accent-bright" />
            </div>
          </Reveal>
        </RevealGroup>
      </Container>

      <Hairline />

      {/* THE FEATURE PANEL — every instrument, one machined spread (founder).
          All real, shipped features; counts from CONTENT_FACTS. */}
      <Container as="section" className="py-20 sm:py-24">
        <Reveal standalone variant="engrave">
          <SectionHeading
            align="center"
            eyebrow="What's inside"
            title="Every instrument you need to pass — in one room"
            className="mx-auto"
          />
        </Reveal>
        <Reveal standalone variant="plate" className="mx-auto mt-12">
          <div className="overflow-hidden rounded-lg border border-border bg-surface-1 shadow-card">
            <ul className="grid divide-y divide-border sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  tag: 'Instructor',
                  title: 'The Chief',
                  body: 'Socratic, plant-floor coaching — every answer grounded in the verified bank and cited to source, on call at 11 p.m. before a 6 a.m. shift.',
                },
                {
                  tag: 'Engine',
                  title: 'Adaptive practice',
                  body: 'Every question is matched to your current mastery. The engine tracks your weak areas and keeps returning to them until they hold.',
                },
                {
                  tag: 'Teaching',
                  title: 'Every miss explained',
                  body: 'Elaborated feedback on every wrong answer — why the right one is right, and why the option you chose is the common trap.',
                },
                {
                  tag: 'Simulator',
                  title: `${CONTENT_FACTS.examSimQuestions}-question exam sim`,
                  body: 'The real SOPEEC format at the real weightings — open code book, the 65% line drawn, no feedback until you submit.',
                },
                {
                  tag: 'Memory',
                  title: 'Spaced-repetition review',
                  body: 'Every miss is scheduled back just before you would forget it, so what you study holds to exam day — not just until tonight.',
                },
                {
                  tag: 'Verdict',
                  title: 'Honest readiness engine',
                  body: 'One needle that tells you when you are genuinely ready to sit — clear it by passing timed mocks at 85%+ under the clock.',
                },
                {
                  tag: 'Lessons',
                  title: `${formatCount(CONTENT_FACTS.lessonCount)} guided lessons`,
                  body: 'Written to the published SOPEEC syllabus tree and its real exam weightings — the complete path from foundation to exam-ready.',
                },
                {
                  tag: 'Gauges',
                  title: 'A gauge per unit',
                  body: 'A mastery gauge for every PanGlobal unit of your paper — watch each one climb as you drill, and see exactly what is left.',
                },
                {
                  tag: 'Free tools',
                  title: 'The Instrument Bench',
                  body: 'Steam tables, the formula reference, and the code map — free, no account, open to every engineer in the trade.',
                },
              ].map((f) => (
                <li key={f.title} className="flex flex-col gap-2 p-6 sm:[&:nth-child(odd)]:border-r sm:[&:nth-child(odd)]:border-r-border lg:[&:nth-child(odd)]:border-r-0 lg:[&:not(:nth-child(3n))]:border-r lg:[&:not(:nth-child(3n))]:border-r-border">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                    {f.tag}
                  </span>
                  <h3 className="font-serif text-card-h3 font-semibold text-text">{f.title}</h3>
                  <p className="text-body-sm text-text-secondary">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </Container>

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
        {/* ONE machined sequence strip (it IS an ordered list) — kills the
            four-floating-cards dead zone at 1440; a hairline rail at 375. */}
        <Reveal standalone variant="plate" className="mx-auto mt-12">
          <ol className="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface-1 shadow-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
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
              <li key={s.step} className="flex flex-col gap-2.5 p-6">
                <span className="font-mono text-readout font-bold text-accent">{s.step}</span>
                <h3 className="font-serif text-card-h3 font-semibold text-text">{s.title}</h3>
                <p className="text-body-sm text-text-secondary">{s.body}</p>
              </li>
            ))}
          </ol>
        </Reveal>
        <Reveal standalone variant="engrave" className="mt-8 text-center">
          <Link
            href="/science"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-accent underline underline-offset-4"
          >
            The science behind every step →
          </Link>
        </Reveal>
      </Container>

      {/* WALK THE FLOOR — the real rooms, framed as docked instruments on iron
          (founder: show what the learning environment actually looks like).
          Real product screenshots, refreshed via _shot-tour.mjs. */}
      <section aria-labelledby="tour-heading" className="bg-iron text-on-iron">
        <Container className="py-16 sm:py-20">
          <Reveal standalone variant="engrave">
            <IronEyebrow>Walk the floor</IronEyebrow>
            <h2
              id="tour-heading"
              className="mt-5 max-w-[24ch] font-serif text-[30px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]"
            >
              This is the room <em className="not-italic text-accent-bright">you&apos;ll work in</em>.
            </h2>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
              Not mockups — the actual learning environment, as it looks the day you sign in.
            </p>
          </Reveal>
          <RevealGroup variant="plate" count={4} className="mt-10 grid gap-5 sm:grid-cols-2">
            {[
              {
                src: '/screens/tour-classroom.png',
                alt: 'The class home — your path, readiness gauge, and today’s session plan',
                caption: 'The class home',
                sub: 'Your path, your readiness, today’s plan',
              },
              {
                src: '/screens/tour-practice.png',
                alt: 'The practice chamber — an adaptive question beside your live mastery gauge',
                caption: 'The practice chamber',
                sub: 'Adaptive drills, your gauge climbing live',
              },
              {
                src: '/screens/tour-exam.png',
                alt: 'The exam room — pick your paper and sit the real format under the clock',
                caption: 'The exam room',
                sub: 'The real format, under the clock',
              },
              {
                src: '/screens/tour-chief.png',
                alt: 'The Chief’s room — Socratic coaching grounded in the verified bank',
                caption: 'The Chief’s room',
                sub: 'Coaching that cites its sources',
              },
            ].map((frame) => (
              <Reveal key={frame.caption} variant="plate">
                <figure className="overflow-hidden rounded-2xl bg-surface-1 text-text shadow-lg">
                  {/* Fixed-aspect frame: the four sources differ in aspect, which
                      left the grid rows misaligned — one crop window for all. */}
                  <div className="relative aspect-[8/5] w-full overflow-hidden border-b border-border">
                    <Image
                      src={frame.src}
                      alt={frame.alt}
                      fill
                      sizes="(min-width: 640px) 50vw, 100vw"
                      className="object-cover object-top"
                    />
                  </div>
                  <figcaption className="flex items-baseline justify-between gap-3 px-5 py-3.5">
                    <span className="font-serif text-[16px] font-semibold text-text">
                      {frame.caption}
                    </span>
                    <span className="text-right font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
                      {frame.sub}
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </RevealGroup>
        </Container>
        <div aria-hidden className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
        </div>
      </section>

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
        {/* THE STAMPED CERTIFICATE PLATE — double-rule frame; the serif
            "Guaranteed." (never a giant green "100%": a numeral scanned as a
            too-good-to-be-true pass-rate claim), its condition attached, and
            the proof counts as one engraved readout strip. No button — a quiet
            trust screen. */}
        <Reveal standalone variant="plate" className="mx-auto mt-12 max-w-3xl">
          <div className="relative rounded-lg border border-border bg-surface-1 p-8 shadow-card sm:p-12">
            <span aria-hidden className="pointer-events-none absolute inset-3 rounded-md border border-border" />
            {/* The ONE stamp on the site — it descends, compresses, settles dead. */}
            {/* w-fit: the stamp's pre-fire state is scale(1.45) — on a full-width
                block that phantom width dragged the page 8px wider on mobile. */}
            <StampReveal className="mx-auto w-fit">
              <span className="block text-center font-serif text-display-1 font-semibold leading-none text-success-text">
                Guaranteed.
              </span>
            </StampReveal>
            <p className="mx-auto mt-3 max-w-sm text-center text-[15px] text-text-secondary">
              Complete the program and you pass — or you keep training free until you do. Fail the
              sitting, show us the result, and your access reopens free.
            </p>
            {/* The two COUNTS roll up on first view (CounterRoll); "Audited" is
                a claim, not a count — it stays static. */}
            <dl className="mt-8 grid grid-cols-1 divide-y divide-border border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                {
                  // No format prop: functions can't cross the server→client boundary;
                  // CounterRoll's default IS formatCount (en-CA separators).
                  // Trust teal (not plain ink): these audited COUNTS are the
                  // credibility proof, so they carry the competence cue.
                  value: <CounterRoll value={CONTENT_FACTS.questionCount} />,
                  label: 'Original questions, every answer key audited',
                  valueClass: 'text-trust-text',
                },
                {
                  value: 'Audited',
                  label: 'Every correction logged, not buried',
                  valueClass: 'text-success-text',
                },
                {
                  value: <CounterRoll value={CONTENT_FACTS.lessonCount} />,
                  label: 'Guided lessons',
                  valueClass: 'text-trust-text',
                },
              ].map((s) => (
                <div key={s.label} className="px-4 py-4 text-center">
                  <dd className={`font-mono text-2xl font-bold tabular-nums ${s.valueClass}`}>
                    {s.value}
                  </dd>
                  <dt className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                    {s.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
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

      {/* THE MONEY STORY — a full-bleed iron ledger band: the descending cost
          ledger ($600+ → $2,400 → hot) physically above the three ways in,
          docked on iron as raised paper instrument panels. */}
      <section aria-labelledby="money-heading" className="bg-iron text-on-iron">
        <Container className="py-16 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-center lg:gap-14">
            <Reveal standalone variant="engrave">
              <IronEyebrow>The honest math</IronEyebrow>
              <h2
                id="money-heading"
                className="mt-5 max-w-[24ch] font-serif text-[30px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]"
              >
                A clear path from your first question to{' '}
                <em className="not-italic text-accent-bright">chief engineer</em>
              </h2>
              <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
                And miss the 65% pass mark by a point? ABSA charges $
                {EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} to rewrite and the next
                sitting is months away. Here, one payment keeps your access until you pass — we never
                charge you to fail.
              </p>
              <Link
                href="/pricing"
                className="mt-4 inline-flex min-h-11 items-center rounded-sm font-medium text-on-iron/85 underline underline-offset-4 hover:text-on-iron focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright"
              >
                See transparent pricing →
              </Link>
            </Reveal>
            {/* The descending ledger — the $2,400 anchor above the hot ask. */}
            <Reveal standalone variant="iron">
              <div className="divide-y divide-on-iron/10 rounded-xl border border-on-iron/15 bg-on-iron/5">
                <LedgerRow
                  label="Per paper elsewhere — practice exams and a textbook, no teaching"
                  value={`$${INCUMBENT_PRICE_PER_PAPER_CAD}+`}
                />
                <LedgerRow
                  label="A full 3rd Class in those materials"
                  value={`$${INCUMBENT_THIRD_CLASS_CAD.toLocaleString()}`}
                />
                <LedgerRow
                  label="The whole 3rd Class here — guided, adaptive, yours until you pass"
                  value={`$${PRICES_CAD.LEVEL_PASS['3rd'].toLocaleString()}`}
                  hot
                />
              </div>
            </Reveal>
          </div>
          {/* THE THREE WAYS IN — raised paper panels docked on iron; the
              featured plate lands last (+0.12s machined delay). */}
          <RevealGroup variant="plate" count={3} className="mt-12 grid gap-5 sm:grid-cols-3">
            {LADDER.map((tier) => (
              <Reveal key={tier.tier} variant="plate" featured={tier.featured} className="h-full">
                <div className="relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl bg-surface-1 p-6 text-text shadow-lg">
                  {tier.featured && (
                    <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent-bright" />
                  )}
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
                </div>
              </Reveal>
            ))}
          </RevealGroup>
        </Container>
        {/* Decorative nod to the 65% pass line — never labeled. */}
        <div aria-hidden className="h-[3px] bg-iron-700">
          <div className="h-full w-[65%] bg-accent-bright" />
        </div>
      </section>

      {/* FAQ — objection handling, two-column at lg (sticky heading left) so
          the ledger never swims in paper. */}
      <Container as="section" className="py-20 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
          <Reveal standalone variant="engrave" className="lg:sticky lg:top-24 lg:self-start">
            <SectionHeading eyebrow="Questions" title="Straight answers, before you start" />
          </Reveal>
          {/* Objections rule into the book top→bottom — a ledger, not a pile. */}
          <RevealGroup variant="ledger">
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
        </div>
      </Container>

      {/* FINAL CLOSE — an iron band, ONE action, the ghost gauge as the open
          loop: the visitor's needle doesn't exist yet. */}
      <section aria-labelledby="close-heading" className="overflow-hidden bg-iron text-on-iron">
        <Container className="py-20 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[auto_1fr] lg:gap-16">
            <Reveal standalone variant="plate">
              <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 text-text shadow-lg">
                <GaugeDial value={0} size={150} zoneMode="readiness" aria-label="Readiness: first reading pending" />
                <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
                  First reading pending
                </p>
              </div>
            </Reveal>
            <Reveal standalone variant="engrave">
              <h2
                id="close-heading"
                className="max-w-[22ch] font-serif text-[30px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]"
              >
                Take the first lesson free —{' '}
                <em className="not-italic text-accent-bright">and feel the difference.</em>
              </h2>
              <Button asChild size="lg" className="mt-6 w-full focus-visible:ring-offset-iron sm:w-auto">
                <Link href="/onboarding">Take the first lesson free</Link>
              </Button>
              <p className="mt-3 max-w-[52ch] font-mono text-xs leading-relaxed text-on-iron-muted">
                One full lesson and your placement diagnostic. No card required.
              </p>
              {/* Trust adjacency (0.4): the final ask keeps a trust surface in
                  its own viewport. */}
              <p className="mt-4 max-w-[60ch] text-[13px] text-on-iron-muted">
                {SITE.notAffiliatedDisclaimer}
              </p>
            </Reveal>
          </div>
        </Container>
        {/* Empty redline — the reading not yet taken; rhymes with the gauge. */}
        <div aria-hidden className="h-[3px] bg-iron-700" />
      </section>

      {/* Email capture — secondary, two-column at lg. */}
      <Container as="section" className="py-16 sm:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <Reveal standalone variant="engrave">
            <SectionHeading
              eyebrow="Study with intent"
              title="Exam guidance, in your inbox"
              sub="Short, practical instruction on passing your next paper. No noise — leave anytime."
            />
          </Reveal>
          <Reveal standalone variant="plate">
            {/* Ghost submit — this section is secondary by design; the close
                band above owns the page's final primary (audit finding). */}
            <EmailCaptureForm
              source="landing-footer"
              ctaLabel="Subscribe"
              buttonVariant="ghost"
              className="w-full"
            />
          </Reveal>
        </div>
      </Container>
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

/** One engraved cost-ledger row — label left, mono tabular value right. */
function LedgerRow({ label, value, hot }: { label: string; value: string; hot?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-5 py-4">
      <span className="max-w-[36ch] text-[14px] leading-snug text-on-iron-muted">{label}</span>
      <span
        className={
          hot
            ? 'font-mono text-2xl font-semibold tabular-nums text-accent-bright'
            : 'font-mono text-2xl font-semibold tabular-nums text-on-iron'
        }
      >
        {value}
      </span>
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
