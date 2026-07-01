import Link from 'next/link';
import type { Metadata } from 'next';
import { Button, Card, Container, Eyebrow, SectionHeading, Stat } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { CONTENT_FACTS, SITE, formatCount } from '@/contracts';
import { JsonLd, absoluteUrl, organizationJsonLd } from '@/modules/marketing';

export const metadata: Metadata = {
  title: 'The science of learning',
  description:
    'How Power Eng Academy is built: spaced repetition, active recall, adaptive mastery, interleaving, and plant-floor anchoring — the proven methods that make knowledge hold until exam day. Reviewed by a 1st-class chief power engineer, built to real SOPEEC weightings.',
  alternates: { canonical: absoluteUrl('/science') },
};

/** The learning-science methods the platform actually employs (verifiable in the
 *  product), described in plain English — what it is and why it makes knowledge hold. */
const METHODS = [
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
] as const;

export default function SciencePage() {
  return (
    <div className="contents">
      <JsonLd data={organizationJsonLd()} />

      <Container as="section" className="pb-12 pt-12 text-center sm:pt-16">
        <Reveal standalone className="mx-auto flex max-w-3xl flex-col items-center gap-5">
          <Eyebrow>The science of learning</Eyebrow>
          <h1 className="font-serif text-display-1 font-semibold leading-tight text-text">
            Built on the science of how people actually learn.
          </h1>
          <p className="max-w-2xl text-sub text-text-secondary">
            Most prep hands you a textbook and a bank of questions and wishes you luck. We built the
            opposite — a platform from a team of engineers and learning scientists, designed to teach
            the way the evidence says people actually retain hard, safety-critical material.
          </p>
        </Reveal>
      </Container>

      <Container as="section" className="py-12 sm:py-16">
        <RevealGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {METHODS.map((m) => (
            <Reveal key={m.title} className="h-full">
              <Card padding="lg" className="flex h-full flex-col gap-3">
                <span aria-hidden className="h-1 w-10 rounded-pill bg-accent" />
                <h2 className="font-serif text-card-h3 font-semibold text-text">{m.title}</h2>
                <p className="text-body text-text-secondary">{m.body}</p>
              </Card>
            </Reveal>
          ))}
        </RevealGroup>
      </Container>

      {/* Rigor — the verified proof, no claims we haven't earned. */}
      <Container as="section" className="py-12 sm:py-16">
        <Reveal standalone>
          <Card variant="feature" padding="lg" className="flex flex-col items-center gap-6 text-center">
            <Eyebrow>Rigour you can check</Eyebrow>
            <p className="max-w-3xl font-serif text-display-2 font-semibold leading-tight text-text">
              Every question independently audited. Every lesson written to the real SOPEEC exam
              weightings. The whole bank reviewed and signed off by a 1st-class chief power engineer
              — the highest ticket in the trade — because &ldquo;SME reviewed&rdquo; means nothing
              when no one stands behind it.
            </p>
            <div className="grid w-full max-w-2xl grid-cols-1 gap-5 sm:grid-cols-3">
              <Stat value={formatCount(CONTENT_FACTS.questionCount)} label="Questions, audited" align="center" />
              <Stat value="Independent" label="Third-party answer-key audit" tone="success" align="center" />
              <Stat value={formatCount(CONTENT_FACTS.lessonCount)} label="Guided lessons" align="center" />
            </div>
          </Card>
        </Reveal>
      </Container>

      <Container as="section" className="pb-20 pt-4">
        <Reveal standalone className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
          <h2 className="font-serif text-display-2 font-semibold leading-tight text-text">
            See the standard on your first lesson.
          </h2>
          <Button asChild size="lg">
            <Link href="/onboarding">Take the first lesson free</Link>
          </Button>
          <p className="text-[14px] text-text-secondary">{SITE.notAffiliatedDisclaimer}</p>
        </Reveal>
      </Container>
    </div>
  );
}
