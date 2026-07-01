import Link from 'next/link';
import type { Metadata } from 'next';
import { Button, Container } from '@/components/ui';
import { Reveal, RevealGroup } from '@/components/marketing';
import { CalibratedFold } from '@/components/marketing/calibrated-fold';
import { ReadoutShowcase } from '@/components/marketing/readout-showcase';
import { CONTENT_FACTS, PRICES_CAD, SITE, formatCount } from '@/contracts';
import {
  JsonLd,
  LANDING_FAQ,
  absoluteUrl,
  faqPageJsonLd,
  organizationJsonLd,
  websiteJsonLd,
} from '@/modules/marketing';
import { EXTERNAL_REFERENCE_FEES, classPassPrice, paperPassPrice } from '@/modules/payments/pricing';
import { CODE_LOOKUP_DATA } from '@/data/code-lookup-data';
import { EmailCaptureForm } from '@/modules/marketing/email-capture-form';

/**
 * HOME — CALIBRATED master blueprint (content-verification/CALIBRATED-BLUEPRINT.json),
 * built from the blank-page design competition. Eleven sections, each with ONE
 * job; three inverted "dark rooms" (S2 Math, S6 Guarantee, S11 Close); every
 * number from contracts; every claim on the fact sheet or it doesn't ship.
 * Mobile-first: the pinned CTA bar lives in CalibratedFold; the page carries
 * bottom padding on mobile so nothing hides beneath it.
 */

export const metadata: Metadata = {
  title: { absolute: `${SITE.name} — ${SITE.tagline}` },
  description:
    'SOPEEC-standard power-engineering exam prep with a guarantee: complete the program, and if you fail the sitting your access reopens free. 3,487 audited questions, 227 guided lessons, an honest readiness score. Start free — no card.',
  alternates: { canonical: absoluteUrl('/') },
  openGraph: {
    title: `${SITE.name} — ${SITE.tagline}`,
    description:
      'Never pay us to fail: one-time pricing, access until you pass, and a readiness score that won’t flatter you. Start free — no card, no email until you see your number.',
    url: absoluteUrl('/'),
    siteName: SITE.name,
    type: 'website',
  },
};

/** Build-date stamp for the status board — injected at build, never hardcoded. */
const BUILD_DATE = new Date().toISOString().slice(0, 10);

/** Real preview rows for the tools band — live data, inspect-element verifiable. */
const STEAM_PREVIEW = (() => {
  const table = CODE_LOOKUP_DATA.find((e) => e.id === 'steam-sat-pressure');
  if (!table || table.kind !== 'table') return [];
  return table.rows.filter((r) => [400, 500, 600].includes(Number(r[0])));
})();

/** The manifest — every hard number on one plate (S5). */
const MANIFEST_ROWS = [
  {
    value: formatCount(CONTENT_FACTS.questionCount),
    label: 'original exam-style questions, every answer key independently audited',
    detail:
      "Every answer key was checked by an independent auditor against source references. We don't name the auditor publicly; we do publish every correction ever made, dated, in the open changelog.",
  },
  { value: String(CONTENT_FACTS.lessonCount), label: 'guided lessons across the syllabus' },
  {
    value: '4×',
    label: 'every wrong answer gets its own written explanation of why it traps people',
  },
  {
    value: `${CONTENT_FACTS.examSimQuestions}-Q`,
    label: 'open-code-book exam simulator, built like the real sitting',
  },
  { value: 'SM-2', label: 'spaced repetition schedules reviews right before you’d forget' },
  { value: '1', label: 'readiness score, gated on real mocks. It moves when you earn it.' },
] as const;

/** S7 — the refusal ledger: struck-through claims → the checkable alternative. */
const WONT_SHOW = [
  {
    refused: 'Glowing testimonials',
    instead: "We're new. The free first lesson is the testimonial — judge it yourself.",
  },
  {
    refused: 'A pass-rate percentage',
    instead:
      "Regulators don't report our students' results to us, and we won't print a number we can't prove. We show you the readiness score that predicts YOUR result instead.",
  },
  {
    refused: "Our auditor's name",
    instead: 'Not public. What is public: every correction ever made to the bank, dated, in the changelog.',
  },
  {
    refused: 'Countdown timers',
    instead: 'The only clock that matters is your sitting date.',
  },
] as const;

/** S6 — the guarantee, in plain English (inline, never buried on a legal page). */
const GUARANTEE_TERMS = `The guarantee, in plain English. (1) What you have to do: complete your program — work through the guided lessons for your paper or class and take the mock exams. Your progress tracker shows exactly what counts, and you see the same tracker we do; there is no hidden checklist. (2) What happens if you fail: sit your real SOPEEC-standardized exam with your provincial regulator, and if you don't pass, send us the result — a photo or forwarded email of the official notice is enough. (3) What we do: your full access reopens, free, and stays open until you pass. Not a discount code. Not a store credit. The same complete program you paid for, reopened at no charge, for as many attempts as you honestly need. What this guarantee is not: it is not a cash refund — the promise is that you will never pay us twice for the same ticket, not that the purchase becomes free if you change your mind. It does not cover your regulator's fees: exam bookings, re-write fees (ABSA's is $${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} per paper), and study time are between you and them — which is exactly why your prep should not add a second bill for a failed attempt. It applies to one-time Passes (Paper Pass and Class Pass); the optional monthly Practice subscription is simply cancel-anytime and doesn't need a guarantee. Fine points, stated plainly: "complete the program" exists so the guarantee protects people who used the prep, not accounts that never opened it; if life gets in the way and you're close, write to us — we read every one of these ourselves and the default answer is yes. Access reopens within a business day of your result being confirmed. That's the whole thing. No asterisks beyond these words.`;

export default function HomePage() {
  return (
    <div className="contents">
      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), faqPageJsonLd(LANDING_FAQ)]} />

      {/* Mobile: room for the pinned CTA bar (in CalibratedFold, fixed bottom). */}
      <div className="pb-24 lg:pb-0">
        {/* ================= S1 — THE FOLD: one real question ================= */}
        <CalibratedFold />

        {/* ================= S2 — THE MATH (dark room #1) ================= */}
        <section className="bg-iron py-16 sm:py-24">
          <Container className="max-w-2xl">
            <Reveal standalone className="flex flex-col gap-6">
              <p className="font-mono text-[11px] uppercase tracking-label text-on-iron-muted">
                The math
              </p>
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-on-iron">
                Failing isn&apos;t a grade. It&apos;s an invoice.
              </h2>
              <dl className="flex flex-col gap-3 font-mono text-[13px] uppercase tracking-wide text-on-iron sm:text-[14px]">
                {[
                  {
                    k: 'ABSA re-write fee, per paper',
                    v: `$${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)}`,
                  },
                  { k: 'Next available sitting', v: 'MONTHS OUT' },
                  { k: 'Shifts spent re-studying', v: 'YOURS' },
                ].map((row) => (
                  <div key={row.k} className="flex items-baseline gap-2">
                    <dt className="shrink-0">{row.k}</dt>
                    <span
                      aria-hidden
                      className="mx-1 flex-1 border-b border-dotted border-on-iron/30"
                    />
                    <dd className="shrink-0 font-bold tabular-nums text-[#ff6b5e]">{row.v}</dd>
                  </div>
                ))}
              </dl>
              <p className="max-w-prose text-[16px] leading-[1.6] text-on-iron-muted">
                The exam has a real price to fail. Your prep should carry that risk, not you.
                That&apos;s what the guarantee is for.{' '}
                <a href="#guarantee" className="text-on-iron underline underline-offset-4">
                  How the guarantee works ↓
                </a>
              </p>
              <p className="font-mono text-[10px] uppercase tracking-label text-on-iron-muted">
                Re-write fee from ABSA&apos;s published schedule. Other regulators set their own —
                check yours. We&apos;d rather you did.
              </p>
            </Reveal>
          </Container>
        </section>

        {/* ================= S3 — THE CHIEF (stamped example) ================= */}
        <Container as="section" className="py-16 sm:py-24">
          <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal standalone className="flex flex-col gap-4">
              <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">
                Your instructor
              </p>
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-text">
                The Chief remembers every mistake you make.
              </h2>
              <p className="max-w-prose text-[16px] leading-[1.6] text-text-secondary">
                Not a chatbot with amnesia. The Chief keeps a working model of you — what you know,
                what you fumble under pressure, what slipped last week — and teaches to it.
              </p>
            </Reveal>
            <Reveal standalone>
              <div className="relative rounded-xl border border-border bg-surface-1 p-5 shadow-card">
                <span className="absolute right-4 top-4 rounded border border-border px-2 py-0.5 font-mono text-[9px] uppercase tracking-label text-text-muted">
                  Example session
                </span>
                <div className="mt-6 flex flex-col gap-3">
                  {[
                    {
                      who: 'chief',
                      text: 'Before we start — last session you mixed up gauge and absolute pressure twice. Thirty seconds on the steam tables, then we move on.',
                    },
                    { who: 'you', text: 'Fair.' },
                    {
                      who: 'chief',
                      text: 'A gauge reads 500 kPa on a saturated steam line. Where do you look up the temperature — and which column trips people?',
                    },
                  ].map((m, i) => (
                    <div
                      key={i}
                      className={m.who === 'chief' ? 'flex items-start gap-2.5' : 'flex justify-end'}
                    >
                      {m.who === 'chief' && (
                        <span
                          aria-hidden
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-iron font-serif text-[13px] font-semibold text-on-iron"
                        >
                          C
                        </span>
                      )}
                      <p
                        className={
                          m.who === 'chief'
                            ? 'max-w-[85%] rounded-lg bg-surface-2 px-3.5 py-2.5 text-[14px] leading-[1.55] text-text'
                            : 'max-w-[75%] rounded-lg bg-accent-soft px-3.5 py-2.5 text-[14px] leading-[1.55] text-text'
                        }
                      >
                        {m.text}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 font-mono text-[10px] uppercase leading-relaxed tracking-label text-text-muted">
                  Stamped as an example because we don&apos;t fake transcripts. Your model persists
                  across every session.
                </p>
              </div>
            </Reveal>
          </div>
        </Container>

        {/* ================= S4 — THE READINESS READOUT ================= */}
        <Container as="section" className="py-16 sm:py-24">
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
            <Reveal standalone className="flex flex-col gap-4">
              <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">
                The honest number
              </p>
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-text">
                A readiness score you can&apos;t sweet-talk.
              </h2>
            </Reveal>
            <Reveal standalone>
              <ReadoutShowcase />
            </Reveal>
            <Reveal standalone className="flex flex-col gap-3 text-[16px] leading-[1.6] text-text-secondary">
              <p>
                Most prep tells you you&apos;re doing great, right up until the sitting tells you
                otherwise. Your readiness score is gated on real {CONTENT_FACTS.examSimQuestions}
                -question mocks under exam conditions — not on how many videos you watched.
              </p>
              <p>
                It goes up when you demonstrate knowledge. It goes down when you&apos;d fail today.
                When it says book the exam, you book the exam.
              </p>
              <p>No streaks. No confetti. A number you can take into the room.</p>
            </Reveal>
          </div>
        </Container>

        {/* ================= S5 — THE MANIFEST (spec plate) ================= */}
        <Container as="section" className="py-16 sm:py-24">
          <Reveal standalone className="mx-auto mb-8 flex max-w-2xl flex-col gap-3">
            <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">
              What&apos;s inside
            </p>
            <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-text">
              The whole system, on one plate.
            </h2>
          </Reveal>
          <Reveal standalone>
            <div className="mx-auto max-w-[880px] rounded-xl border border-border bg-surface-1 p-1 shadow-card">
              <div className="rounded-lg border border-border">
                <dl className="grid grid-cols-1 sm:grid-cols-2">
                  {MANIFEST_ROWS.map((row, i) => (
                    <div
                      key={row.value + row.label}
                      className={[
                        'flex flex-col gap-1 border-border p-5',
                        i !== 0 ? 'border-t sm:border-t' : '',
                        i % 2 === 1 ? 'sm:border-l' : '',
                        i === 1 ? 'sm:border-t-0' : '',
                      ].join(' ')}
                    >
                      <dt className="font-mono text-[22px] font-bold tabular-nums text-text">
                        {row.value}
                      </dt>
                      <dd className="text-[14px] leading-[1.5] text-text-secondary">
                        {row.label}
                        {'detail' in row && row.detail ? (
                          <details className="mt-1.5">
                            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-label text-accent">
                              About the audit
                            </summary>
                            <p className="mt-1.5 text-[13px] leading-[1.55] text-text-muted">
                              {row.detail}{' '}
                              <Link href="/changelog" className="text-accent underline underline-offset-4">
                                See the changelog →
                              </Link>
                            </p>
                          </details>
                        ) : null}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="border-t border-border px-5 py-2 text-center font-mono text-[9px] uppercase tracking-label text-text-muted">
                  powerengacademy.com · spec sheet · rev {BUILD_DATE.slice(0, 4)}
                </p>
              </div>
            </div>
          </Reveal>
        </Container>

        {/* ================= S6 — THE GUARANTEE (dark room #2) ================= */}
        <section id="guarantee" className="scroll-mt-24 bg-iron py-16 sm:py-24">
          <Container className="max-w-2xl">
            <Reveal standalone className="flex flex-col gap-6">
              <p className="font-mono text-[11px] uppercase tracking-label text-on-iron-muted">
                The guarantee
              </p>
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-on-iron">
                Never pay us to fail.
              </h2>
              <div className="rounded-xl border border-on-iron/25 p-5 sm:p-7">
                <ol className="flex flex-col gap-5">
                  {[
                    'Complete your program. Lessons done, mocks taken. We track it; you see the same tracker we do.',
                    'Sit the exam. If you fail it, send us the result.',
                    'Your full access reopens, free, until you pass. Not a discount. Not a store credit. Reopened.',
                  ].map((clause, i) => (
                    <li key={i} className="flex items-start gap-4">
                      <span className="font-mono text-[15px] font-bold text-accent-bright">
                        0{i + 1}
                      </span>
                      <p className="text-[16px] leading-[1.6] text-on-iron">{clause}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <p className="max-w-prose text-[15px] leading-[1.6] text-on-iron-muted">
                We can&apos;t pay your re-write fee — that&apos;s between you and your regulator.
                But you will never pay us twice for the same ticket.
              </p>
              <details className="group">
                <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-label text-on-iron underline underline-offset-4">
                  Full terms in plain English — no surprises →
                </summary>
                <p className="mt-3 max-w-prose text-[14px] leading-[1.65] text-on-iron-muted">
                  {GUARANTEE_TERMS}
                </p>
              </details>
            </Reveal>
          </Container>
        </section>

        {/* ================= S7 — WHAT WE WON'T SHOW YOU ================= */}
        <section className="border-t border-iron-700 bg-iron py-14 sm:py-20">
          <Container className="max-w-2xl">
            <Reveal standalone className="flex flex-col gap-6">
              <h2 className="font-serif text-[clamp(1.5rem,5vw,2.25rem)] font-semibold leading-[1.12] text-on-iron">
                What we won&apos;t show you.
              </h2>
              <ul className="flex flex-col gap-5">
                {WONT_SHOW.map((row) => (
                  <li key={row.refused} className="flex flex-col gap-1">
                    <span className="font-mono text-[13px] uppercase tracking-wide text-on-iron-muted line-through decoration-danger decoration-2">
                      {row.refused}
                    </span>
                    <p className="text-[15px] leading-[1.6] text-on-iron">{row.instead}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </Container>
        </section>

        {/* ================= S8 — FREE TOOLS (generosity band) ================= */}
        <Container as="section" className="py-14 sm:py-20">
          <Reveal standalone className="mx-auto flex max-w-2xl flex-col gap-4">
            <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">
              Free means free
            </p>
            <p className="text-[17px] leading-[1.6] text-text">
              Steam tables and the full formula reference. No signup. No email. Keep them for
              shift.
            </p>
            <div className="overflow-hidden rounded-xl border border-border bg-surface-1 shadow-card">
              <table className="w-full font-mono text-[12px] tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left text-text-muted">
                    <th className="px-3 py-2 font-medium">kPa</th>
                    <th className="px-3 py-2 font-medium">Tsat °C</th>
                    <th className="px-3 py-2 font-medium">vg m³/kg</th>
                    <th className="px-3 py-2 font-medium">hg kJ/kg</th>
                  </tr>
                </thead>
                <tbody>
                  {STEAM_PREVIEW.map((r) => (
                    <tr key={String(r[0])} className="border-b border-border last:border-b-0 text-text">
                      <td className="px-3 py-2">{r[0]}</td>
                      <td className="px-3 py-2">{r[1]}</td>
                      <td className="px-3 py-2">{r[3]}</td>
                      <td className="px-3 py-2">{r[6]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[13px] leading-[1.5] text-text-muted">
              The same tables our {formatCount(CONTENT_FACTS.questionCount)} answer keys are
              checked against — including the question you just answered.
            </p>
            <Link
              href="/tools"
              className="inline-flex min-h-[44px] w-fit items-center font-medium text-accent underline underline-offset-4"
            >
              Open free at /tools →
            </Link>
          </Reveal>
        </Container>

        {/* ================= S9 — PRICING PREVIEW ================= */}
        <Container as="section" className="py-16 sm:py-24">
          <Reveal standalone className="mx-auto mb-8 flex max-w-2xl flex-col gap-3">
            <p className="font-mono text-[11px] uppercase tracking-label text-text-muted">Pricing</p>
            <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-text">
              Pay once. It&apos;s yours until you pass.
            </h2>
            <p className="max-w-prose text-[16px] leading-[1.6] text-text-secondary">
              No subscription required. No renewal ambush. The guarantee applies to every plan.
            </p>
          </Reveal>
          <RevealGroup className="mx-auto grid max-w-[880px] gap-5 sm:grid-cols-2">
            {[
              {
                name: 'Paper Pass',
                price: `$${paperPassPrice('4th')} (4th) / $${paperPassPrice('3rd')} (3rd)`,
                bullets: [
                  'One paper, complete: lessons, full question bank, simulator, the Chief',
                  'Yours until you pass — guaranteed.',
                ],
                tag: null,
              },
              {
                name: 'Class Pass',
                price: `$${classPassPrice('4th')} (4th) / $${classPassPrice('3rd').toLocaleString()} (3rd)`,
                bullets: [
                  'Every paper in your class, one purchase',
                  'Yours until you pass — guaranteed.',
                ],
                // "MOST COMPLETE", never "most popular" — we have no popularity data.
                tag: 'MOST COMPLETE',
              },
            ].map((plan) => (
              <Reveal key={plan.name} className="h-full">
                <div className="relative flex h-full flex-col gap-3 rounded-xl border border-border bg-surface-1 p-6 shadow-card">
                  {plan.tag && (
                    <span className="absolute right-4 top-4 font-mono text-[9px] uppercase tracking-label text-text-muted">
                      {plan.tag}
                    </span>
                  )}
                  <h3 className="font-serif text-[22px] font-semibold text-text">{plan.name}</h3>
                  <p className="font-mono text-[18px] font-bold tabular-nums text-text">
                    {plan.price}{' '}
                    <span className="text-[11px] font-normal uppercase text-text-muted">
                      one-time
                    </span>
                  </p>
                  <ul className="flex flex-col gap-1.5 text-[14px] leading-[1.55] text-text-secondary">
                    {plan.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </RevealGroup>
          <Reveal standalone className="mx-auto mt-6 flex max-w-[880px] flex-col gap-3">
            <p className="font-mono text-[10px] uppercase tracking-label text-text-muted">
              Optional: practice sub ${PRICES_CAD.PRACTICE_MONTHLY}/mo — extra drilling, cancel
              anytime. Nobody needs it to pass.
            </p>
            <p className="text-[15px] leading-[1.6] text-text-secondary">
              Not sure? The first lesson and placement are free, and we never ask for a card to try
              them.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Button asChild size="lg">
                <Link href="/onboarding">Start free first →</Link>
              </Button>
              <Link
                href="/pricing"
                className="inline-flex min-h-[44px] items-center font-medium text-accent underline underline-offset-4"
              >
                See full pricing →
              </Link>
            </div>
          </Reveal>
        </Container>

        {/* ================= S10 — STATUS BOARD + STRAIGHT ANSWERS ================= */}
        <Container as="section" className="py-16 sm:py-24">
          <div className="mx-auto flex max-w-2xl flex-col gap-10">
            <Reveal standalone className="flex flex-col gap-4">
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.1] text-text">
                What&apos;s live. What&apos;s not. No asterisks.
              </h2>
              <p className="font-mono text-[10px] uppercase tracking-label text-text-muted">
                Paper coverage — updated {BUILD_DATE}
              </p>
              <div className="overflow-hidden rounded-xl border border-border bg-surface-1 shadow-card">
                {[
                  { name: '4th Class', status: 'LIVE NOW', live: true },
                  { name: '3rd Class', status: 'LIVE NOW', live: true },
                  { name: '2nd Class', status: 'IN PRODUCTION', live: false },
                  { name: '1st Class', status: 'IN PRODUCTION', live: false },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0"
                  >
                    <span className="font-serif text-[18px] font-semibold text-text">
                      {row.name}
                    </span>
                    <span className="flex items-center gap-4">
                      <span
                        className={
                          row.live
                            ? 'font-mono text-[10px] uppercase tracking-label text-success-text'
                            : 'font-mono text-[10px] uppercase tracking-label text-text-muted'
                        }
                      >
                        {row.status}
                      </span>
                      {row.live ? (
                        <Link
                          href="/onboarding"
                          className="text-[14px] font-medium text-accent underline underline-offset-4"
                        >
                          Start free →
                        </Link>
                      ) : (
                        <Link
                          href="/courses"
                          className="text-[14px] font-medium text-text-muted underline underline-offset-4"
                        >
                          One email when it ships →
                        </Link>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[14px] text-text-muted">
                We&apos;d rather tell you a paper isn&apos;t ready than sell you one that isn&apos;t.
              </p>
            </Reveal>

            <Reveal standalone className="flex flex-col gap-4">
              <h2 className="font-serif text-[clamp(1.5rem,5vw,2.25rem)] font-semibold leading-[1.12] text-text">
                The questions a skeptic should ask.
              </h2>
              <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface-1 shadow-card">
                {LANDING_FAQ.map((f, i) => (
                  <details key={f.question} open={i === 0} className="group px-5 py-4">
                    <summary className="cursor-pointer list-none text-[16px] font-medium text-text [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center justify-between gap-3">
                        {f.question}
                        <span
                          aria-hidden
                          className="font-mono text-text-muted transition-transform group-open:rotate-45"
                        >
                          +
                        </span>
                      </span>
                    </summary>
                    <p className="mt-2 max-w-prose text-[15px] leading-[1.6] text-text-secondary">
                      {f.answer}
                    </p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
        </Container>

        {/* ================= S11 — FINAL CTA (dark room #3) ================= */}
        <section className="bg-iron py-20 sm:py-28">
          <Container className="flex max-w-2xl flex-col items-center gap-6 text-center">
            <Reveal standalone className="flex flex-col items-center gap-6">
              <h2 className="font-serif text-[clamp(1.75rem,6vw,3rem)] font-semibold leading-[1.12] text-on-iron [text-wrap:balance]">
                The first lesson is free. The placement is free. Your card stays in your pocket.
              </h2>
              <Link
                href="/onboarding"
                className="flex h-14 w-full max-w-md items-center justify-center rounded-lg bg-accent text-[17px] font-semibold text-text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
              >
                Start the free first lesson
              </Link>
              <p className="font-mono text-[10px] uppercase tracking-label text-on-iron-muted">
                7 minutes · no card · keep the steam tables either way
              </p>
            </Reveal>
          </Container>
        </section>

        {/* Email capture — secondary, after the close. */}
        <Container as="section" className="py-16 sm:py-20">
          <Reveal standalone className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center">
            <h2 className="font-serif text-[clamp(1.4rem,4.5vw,1.9rem)] font-semibold leading-[1.15] text-text">
              Exam guidance, in your inbox
            </h2>
            <p className="text-[15px] text-text-secondary">
              Short, practical instruction on passing your next paper. No noise — leave anytime.
            </p>
            <EmailCaptureForm source="landing-footer" ctaLabel="Subscribe" className="w-full" />
            <p className="text-[13px] text-text-muted">{SITE.notAffiliatedDisclaimer}</p>
          </Reveal>
        </Container>
      </div>
    </div>
  );
}
