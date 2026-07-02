import Link from 'next/link';
import type { Metadata } from 'next';
import {
  Brain,
  CalendarClock,
  Factory,
  GaugeCircle,
  PencilRuler,
  Shuffle,
} from 'lucide-react';
import { Button, Card, Container, Eyebrow, SectionHeading, Stat } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { CONTENT_FACTS, SITE, formatCount } from '@/contracts';
import { JsonLd, absoluteUrl, organizationJsonLd } from '@/modules/marketing';
import { EXTERNAL_REFERENCE_FEES } from '@/modules/payments/pricing';

export const metadata: Metadata = {
  title: 'The science of learning',
  description:
    'How Power Eng Academy is built: spaced repetition, active recall, adaptive mastery, interleaving, and plant-floor anchoring — the proven methods that make knowledge hold until exam day. Built by a working, certified power engineer to real SOPEEC weightings.',
  alternates: { canonical: absoluteUrl('/science') },
};

/** The learning-science methods the platform actually employs (verifiable in the
 *  product), described in plain English — what it is and why it makes knowledge hold. */
const METHODS = [
  {
    icon: CalendarClock,
    title: 'Spaced repetition',
    body: 'Each idea comes back just as it is about to fade. Reviewing at the edge of forgetting is the single most durable way to move knowledge into long-term memory — so what you study holds until exam day, not just until tonight.',
  },
  {
    icon: Brain,
    title: 'Active recall',
    body: 'The check IS the lesson. Every question makes you retrieve the answer from memory, which builds far stronger, longer-lasting recall than re-reading a page ever could.',
  },
  {
    icon: GaugeCircle,
    title: 'Adaptive mastery',
    body: 'You advance on what you have shown, not on a fixed schedule. The path loops on your weak spots and moves on only once a concept is genuinely yours.',
  },
  {
    icon: Shuffle,
    title: 'Interleaving',
    body: 'Related topics are mixed rather than drilled one block at a time, so you learn to tell apart exactly the concepts the exam will try to confuse.',
  },
  {
    icon: PencilRuler,
    title: 'Worked examples, then fading',
    body: 'You see it solved before you solve it — then the scaffolding falls away as your skill grows, so you build real independence instead of pattern-matching.',
  },
  {
    icon: Factory,
    title: 'Plant-floor anchoring',
    body: 'Every concept is tied to the gauge you will watch, the alarm you will chase, and the safety consequence if it is ignored — knowledge you can stand on, not trivia.',
  },
] as const;

/** The chain of custody every served question passes through — real, checkable
 *  provenance (original authorship, a documented audit-and-remediation pass,
 *  a standing error-report loop). No claims beyond what we have done. */
const VERIFICATION_GATES = [
  {
    title: 'Written to the syllabus',
    body: 'Every question is original, written to the published SOPEEC syllabus and its real exam weightings. Nothing is scraped from forums, recycled from an old bank, or lifted from a textbook.',
  },
  {
    title: 'Audited, key by key',
    body: 'Every answer key went through a documented audit-and-remediation pass, question by question, and every error it caught was corrected — and logged — before that question could reach a learner. One bad key silently teaches you the wrong answer until exam day.',
  },
  {
    title: 'Answerable after it ships',
    body: 'Every question carries a report-a-problem control. Flag anything that reads wrong and a certified power engineer investigates it; a confirmed error is corrected and entered in the correction log. Fixes happen on the record — never quietly.',
  },
] as const;

export default function SciencePage() {
  return (
    <div className="contents">
      <JsonLd data={organizationJsonLd()} />

      {/* Hero renders STATICALLY (sweep #20): every section of this page was
          whileInView-gated (SSR at opacity:0), so pre-hydration — and for any
          JS-blocked visitor — the whole page painted blank. The above-the-fold
          hero must never be animation-gated. */}
      <Container as="section" className="pb-12 pt-12 text-center sm:pt-16">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5">
          <Eyebrow>The science of learning</Eyebrow>
          <h1 className="font-serif text-display-1 font-semibold leading-tight text-text">
            Built on the science of how people actually learn.
          </h1>
          <p className="max-w-2xl text-sub text-text-secondary">
            Most prep hands you a textbook and a bank of questions and wishes you luck. We built the
            opposite — a platform from a team of engineers and learning scientists, designed to teach
            the way the evidence says people actually retain hard, safety-critical material.
          </p>
        </div>
      </Container>

      <Container as="section" className="py-12 sm:py-16">
        <RevealGroup variant="plate" count={6} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {METHODS.map((m) => (
            <Reveal key={m.title} variant="plate" className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-3">
                {/* Real icon, not a bare dash — the dash read as an unfinished
                    placeholder in a section meant to prove intellectual rigour. */}
                <span
                  aria-hidden
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent"
                >
                  <m.icon size={20} strokeWidth={1.75} />
                </span>
                <h2 className="font-serif text-card-h3 font-semibold text-text">{m.title}</h2>
                <p className="text-body text-text-secondary">{m.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      {/* Verification provenance — the chain of custody behind every question.
          Named gates, in order, that a skeptical reader can interrogate — the
          honest counter to anonymous "SME reviewed" badges. */}
      <Container as="section" id="verification" className="scroll-mt-24 py-12 sm:py-16">
        <SectionHeading
          align="center"
          eyebrow="How a question earns its place"
          title="Three gates before a question ever reaches you"
          sub="Wrong answers in this trade have consequences, so the bank is built like plant equipment: specified, inspected, and signed off."
          className="mx-auto"
        />
        {/* A chain of custody reads as a ledger — the gates rule in, in order. */}
        <RevealGroup variant="ledger" className="mt-12 grid gap-5 sm:grid-cols-3">
          {VERIFICATION_GATES.map((gate, i) => (
            <Reveal key={gate.title} variant="ledger" className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-3">
                <span className="font-mono text-label uppercase tracking-label text-accent">
                  Gate 0{i + 1}
                </span>
                <h3 className="font-serif text-card-h3 font-semibold text-text">{gate.title}</h3>
                <p className="text-body text-text-secondary">{gate.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
        {/* Credibility's native ask is "check it yourself" — the one mid-page
            momentum link on an otherwise CTA-silent stretch (cadence 0.3d). */}
        <Reveal standalone variant="engrave" className="mt-8 text-center">
          <Button asChild variant="ghost" size="lg">
            <Link href="/tools">Open the Bench</Link>
          </Button>
        </Reveal>
      </Container>

      {/* Rigor — the verified proof, no claims we haven't earned. */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="plate">
          <Card variant="feature" padding="lg" className="flex flex-col items-center gap-6 text-center">
            <Eyebrow>Rigour you can check</Eyebrow>
            <p className="max-w-3xl font-serif text-display-2 font-semibold leading-tight text-text">
              Every question original. Every lesson written to the real SOPEEC exam weightings.
              Every answer key audited and corrected through a documented pipeline — with the
              correction log to show for it — because &ldquo;expert reviewed&rdquo; means nothing
              when no one shows the work.
            </p>
            <div className="grid w-full max-w-2xl grid-cols-1 gap-5 sm:grid-cols-3">
              <Stat value={formatCount(CONTENT_FACTS.questionCount)} label="Questions, audited" align="center" />
              <Stat value="Audited" label="Every answer key, corrections logged" tone="success" align="center" />
              <Stat value={formatCount(CONTENT_FACTS.lessonCount)} label="Guided lessons" align="center" />
            </div>
          </Card>
        </Reveal>
      </Container>

      {/* Radical transparency — the anti-testimonial. We cannot outnumber anyone's
          reviews honestly yet, so we out-honest them: say why the section is empty
          and exactly what will fill it. No fabricated social proof, ever. */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="plate">
          <Card padding="lg" className="mx-auto flex max-w-3xl flex-col gap-4">
            <Eyebrow>What we won&apos;t show you</Eyebrow>
            <h2 className="font-serif text-display-2 font-semibold leading-tight text-text">
              No testimonials. No invented pass rate. Not yet.
            </h2>
            <p className="text-body text-text-secondary">
              We&apos;re the new academy in this trade. Every glowing review you could read here
              today would be one we wrote ourselves — and if we&apos;d fake a testimonial, you
              shouldn&apos;t trust our answer keys either. So this section stays empty until it can
              be filled honestly.
            </p>
            <p className="text-body text-text-secondary">
              The deal we&apos;ll keep: learners report their real exam results inside the platform,
              and once enough papers have been sat we&apos;ll publish the true pass rate — whatever
              it turns out to be. Until then, judge us on what you can check right now: the three
              gates above, and a first lesson that costs nothing.
            </p>
            <p className="text-body text-text-secondary">
              And the line other sites bury in the footer, in plain sight:{' '}
              {SITE.notAffiliatedDisclaimer} Nobody accredits us and nobody sponsors us — the only
              way we win is if you pass.
            </p>
            <p className="font-mono text-label uppercase tracking-label text-text-muted">
              Reviews written by us: 0 · Reviews paid for: 0 · Numbers published before they&apos;re
              real: 0
            </p>
          </Card>
        </Reveal>
      </Container>

      {/* Risk reversal — the guarantee carries the trust load testimonials would. */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="plate">
          <Card variant="feature" padding="lg" className="flex flex-col items-center gap-4 text-center">
            <Eyebrow>The guarantee</Eyebrow>
            <p className="max-w-2xl font-serif text-display-2 font-semibold leading-tight text-text">
              Fail the paper, and your access reopens free.
            </p>
            <p className="max-w-prose text-body text-text-secondary">
              Complete the program and sit your exam; if you fall short anyway, your full access
              reopens free until you pass — no second payment, no arguing. ABSA&apos;s published
              re-write fee is ${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} a paper
              and the next sitting can be months away. Your prep should carry some of that risk.
              Ours does.
            </p>
          </Card>
        </Reveal>
      </Container>

      <Container as="section" className="pb-20 pt-4">
        <Reveal standalone variant="engrave" className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
          <h2 className="font-serif text-display-2 font-semibold leading-tight text-text">
            See the standard on your first lesson.
          </h2>
          <Button asChild size="lg">
            <Link href="/onboarding">Take the first lesson free</Link>
          </Button>
          {/* Credibility-convinced readers' next gate is SAFETY — hand momentum on. */}
          <Button asChild variant="ghost">
            <Link href="/pricing">See Paper &amp; Class Pass pricing</Link>
          </Button>
          <p className="text-[14px] text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
        </Reveal>
      </Container>
    </div>
  );
}
