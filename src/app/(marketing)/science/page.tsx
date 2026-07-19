import Link from 'next/link';
import type { Metadata } from 'next';
import { Button, Card, Container, Eyebrow, SectionHeading } from '@/components/ui';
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
 *  product), described in plain English — what it is and why it makes knowledge
 *  hold. `cite` stays empty until the founder supplies real references — never
 *  fabricate a citation. */
const METHODS: readonly { title: string; body: string; cite?: string }[] = [
  {
    title: 'Spaced repetition',
    body: 'Each idea comes back just as it is about to fade. Reviewing at the edge of forgetting is the single most durable way to move knowledge into long-term memory — so what you study holds until exam day, not just until tonight.',
  },
  {
    title: 'Active recall',
    body: 'The check IS the lesson. Every question makes you retrieve the answer from memory, which builds far stronger, longer-lasting recall than re-reading a page ever could.',
  },
  {
    title: 'Adaptive mastery',
    body: 'You advance on what you have shown, not on a fixed schedule. The path loops on your weak spots and moves on only once a concept is genuinely yours.',
  },
  {
    title: 'Interleaving',
    body: 'Related topics are mixed rather than drilled one block at a time, so you learn to tell apart exactly the concepts the exam will try to confuse.',
  },
  {
    title: 'Worked examples, then fading',
    body: 'You see it solved before you solve it — then the scaffolding falls away as your skill grows, so you build real independence instead of pattern-matching.',
  },
  {
    title: 'Plant-floor anchoring',
    body: 'Every concept is tied to the gauge you will watch, the alarm you will chase, and the safety consequence if it is ignored — knowledge you can stand on, not trivia.',
  },
];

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

      {/* THE LOGBOOK COVER — a full-bleed iron band. STATIC (sweep #20): the
          above-the-fold hero must never be animation-gated. */}
      <section className="bg-iron text-on-iron">
        <Container className="pb-10 pt-12 sm:pt-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-center">
            <div>
              <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
                <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
                The science of learning
              </p>
              <h1 className="mt-5 max-w-[26ch] font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] xl:text-[40px] [text-wrap:balance]">
                Built on the science of how people{' '}
                <em className="not-italic text-accent-bright">actually learn</em>.
              </h1>
              <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-on-iron-muted">
                Most prep hands you a textbook and a bank of questions and wishes you luck. We built
                the opposite — a platform from a team of engineers and learning scientists, designed
                to teach the way the evidence says people actually retain hard, safety-critical
                material.
              </p>
              <div className="mt-8">
                <Button asChild size="lg" className="w-full focus-visible:ring-offset-iron sm:w-auto">
                  <Link href="/onboarding">Take the first lesson free</Link>
                </Button>
                <p className="mt-3 font-mono text-xs leading-relaxed text-on-iron-muted">
                  One full lesson and your placement diagnostic. No card required.
                </p>
              </div>
            </div>
            {/* The logbook index — real content composing the right half of the
                band at 1440 (it was ~750px of empty iron; audit finding). */}
            <div className="hidden rounded-xl border border-on-iron/15 bg-on-iron/5 p-5 lg:block">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-on-iron-muted">
                Logbook index
              </h2>
              <ol className="mt-3 divide-y divide-on-iron/10">
                {METHODS.map((m, i) => (
                  <li key={m.title} className="flex items-baseline gap-3 py-2">
                    <span aria-hidden="true" className="font-mono text-[11px] font-semibold text-accent-bright">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[14px] text-on-iron">{m.title}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
        </div>
      </section>

      {/* THE NUMBERED LOGBOOK ENTRIES — one bordered spread, engraved entry
          numbers instead of icon squares (numbers are readouts). */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="plate">
          <div className="overflow-hidden rounded-lg border border-border bg-surface-1 shadow-card">
            <ol className="grid sm:grid-cols-2">
              {METHODS.map((m, i) => (
                <li
                  key={m.title}
                  className="flex gap-4 border-t border-border p-6 first:border-t-0 sm:odd:border-r sm:odd:border-r-border sm:[&:nth-child(2)]:border-t-0"
                >
                  <span aria-hidden="true" className="font-mono text-readout font-bold text-accent">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h2 className="font-serif text-card-h3 font-semibold text-text">{m.title}</h2>
                    <p className="mt-1.5 text-body text-text-secondary">{m.body}</p>
                    {m.cite && (
                      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                        {m.cite}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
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
        {/* The process rail — three stations on one line (decorative). Trust teal:
            this is the CREDIBILITY chain of custody, not a call to action, so the
            competence cue carries it instead of the forge accent (which restraint
            also keeps forge off a non-CTA surface). */}
        <div aria-hidden="true" className="relative mx-auto mt-10 hidden h-[3px] max-w-3xl bg-iron-700 sm:block">
          <span className="absolute -top-[4px] left-[16.7%] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-trust" />
          <span className="absolute -top-[4px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-trust" />
          <span className="absolute -top-[4px] left-[83.3%] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-trust" />
        </div>
        {/* A chain of custody reads as a ledger — the gates rule in, in order;
            each carries its stamp bezel (trust-teal edge = the credibility cue). */}
        <RevealGroup variant="ledger" className="mt-5 grid gap-5 sm:grid-cols-3">
          {VERIFICATION_GATES.map((gate, i) => (
            <Reveal key={gate.title} variant="ledger" className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-3 border-t-4 border-t-trust">
                <span className="font-mono text-label uppercase tracking-label text-trust-text">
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

      {/* Rigour — the verified proof as an IRON plate, counts engraved. */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone variant="iron">
          <section className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
            <div className="p-6 md:p-8">
              <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
                <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
                Rigour you can check
              </p>
              <p className="mt-5 max-w-[52ch] font-serif text-[24px] font-semibold leading-snug text-on-iron sm:text-[28px]">
                Every question original. Every lesson written to the real SOPEEC exam weightings.
                Every answer key audited and corrected through a documented pipeline — with the
                correction log to show for it — because &ldquo;expert reviewed&rdquo; means nothing
                when no one <em className="not-italic text-accent-bright">shows the work</em>.
              </p>
            </div>
            <dl className="grid grid-cols-1 border-t border-on-iron/15 bg-iron-800 lg:grid-cols-3">
              <RigourStripCell label="Questions, audited">
                {formatCount(CONTENT_FACTS.questionCount)}
              </RigourStripCell>
              <RigourStripCell label="Corrections logged">Audited</RigourStripCell>
              <RigourStripCell label="Guided lessons">
                {formatCount(CONTENT_FACTS.lessonCount)}
              </RigourStripCell>
            </dl>
            <div aria-hidden="true" className="h-[3px] bg-iron-700">
              <div className="h-full w-full bg-accent-bright" />
            </div>
          </section>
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
            {/* The zero counters, engraved — content-sized so each stays on one
                line (equal grid tracks split the long one; audit finding). */}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                Reviews written by us <span className="font-semibold text-text">0</span>
              </p>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                Reviews paid for <span className="font-semibold text-text">0</span>
              </p>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                Numbers published before they&apos;re real{' '}
                <span className="font-semibold text-text">0</span>
              </p>
            </div>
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

/** Engraved readout cell for the rigour plate strip (ControlBand recipe). */
function RigourStripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-on-iron/10 px-6 py-3.5 first:border-t-0 lg:border-t-0 lg:[&+&]:border-l lg:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        {/* The audited COUNT carries the competence cue in trust teal (AA 6.95:1
            on iron-800) — the credibility proof, distinct from the forge accent. */}
        <span className="font-semibold normal-case tracking-normal text-trust-on-iron">{children}</span>
      </dd>
    </div>
  );
}
