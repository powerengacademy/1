import Link from 'next/link';
import { PRICES_CAD, BANK_UPGRADE_CREDIT } from '@/contracts';
import type { BankStats } from '@/modules/marketing/bank-stats';
import { MARKET_FACTS } from '@/modules/marketing/market-facts';
import { EXPOSURE_RULES } from '@/modules/practice/exposure';
import { seasonMonthlyEquivalent } from '@/modules/payments/pricing';
import { ChartRecorder } from '../chart-recorder';
import { LsLink } from '../ls-link';

const n = (x: number) => x.toLocaleString('en-CA');
const WRAP = 'mx-auto max-w-[1320px] px-5 lg:px-8';

/** Section label in the left margin, like a logsheet's printed field name. */
function Field({ no, children }: { no: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 lg:flex-col lg:gap-2">
      <span className="readout text-[12px] text-ls-graphite">{no}</span>
      <span className="plate">{children}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 01 THE BANK — a parts-catalogue ledger with live counts
// ---------------------------------------------------------------------------
export function BankLedger({ stats }: { stats: BankStats | null }) {
  return (
    <section id="bank" aria-labelledby="bank-h" className="scroll-mt-16 border-t border-ls-ink">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr] lg:py-28`}>
        <Field no="01">The bank</Field>
        <div>
          <h2 id="bank-h" className="w-cond max-w-[16ch] text-[52px] font-extrabold uppercase leading-[0.9] sm:text-[76px] lg:text-[96px]">
            {stats ? (
              <>
                <span className="mark">{n(stats.total)}</span> questions. Every one explained.
              </>
            ) : (
              <>Every question explained.</>
            )}
          </h2>
          <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-ls-graphite">
            Across all six 4th and 3rd Class papers, mapped to the SOPEEC syllabus. Each one tells you
            why the right answer is right and why the one you picked isn&apos;t. Your subscription
            opens the paper you&apos;re writing: every question below for that paper.
          </p>

          <div className="mt-12 border-t-2 border-ls-ink">
            <div className="plate grid grid-cols-[64px_1fr_auto] gap-4 border-b border-ls-ink py-3 text-ls-graphite sm:grid-cols-[88px_1fr_120px_140px]">
              <span>Paper</span>
              <span>Subject</span>
              <span className="hidden sm:block">Class</span>
              <span className="text-right">Questions</span>
            </div>
            {(stats?.papers ?? []).map((p) => (
              <div
                key={p.code}
                className="group grid grid-cols-[64px_1fr_auto] items-center gap-4 border-b border-ls-rule py-4 transition-colors hover:bg-ls-sheet sm:grid-cols-[88px_1fr_120px_140px]"
              >
                <span className="w-wide text-[18px] font-bold">{p.code}</span>
                <span className="text-[17px]">{p.subject}</span>
                <span className="hidden text-[15px] text-ls-graphite sm:block">{p.classLevel} Class</span>
                <span className="readout text-right text-[18px] font-semibold">{n(p.questions)}</span>
              </div>
            ))}
            {stats && (
              <div className="grid grid-cols-[64px_1fr_auto] items-baseline gap-4 border-b-2 border-ls-ink py-4 sm:grid-cols-[88px_1fr_120px_140px]">
                <span className="plate">Total</span>
                <span className="text-[15px] text-ls-graphite">All six papers. One subscription opens one paper; switch any time, free.</span>
                <span className="hidden sm:block" />
                <span className="readout text-right text-[22px] font-bold">{n(stats.total)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 02 INSIDE — the real console, rendered (not a screenshot)
// ---------------------------------------------------------------------------
const DEMO_WEEK = [47, 51, 50, 55, 58, 57, 61];
/** Example learner: share of each section seen, and mastery. Only the progress is invented. */
const DEMO_PROGRESS = [
  { seen: 0.46, mastery: 71 },
  { seen: 0.33, mastery: 52 },
  { seen: 0.28, mastery: 59 },
  { seen: 0.51, mastery: 74 },
];
const DEMO_SEEN_SHARE = 0.36;

export function InsidePreview({ stats }: { stats: BankStats | null }) {
  const sample = stats?.sample ?? null;
  if (!sample) return null;
  const sections = sample.sections.slice(0, 4).map((sec, i) => {
    const p = DEMO_PROGRESS[i % DEMO_PROGRESS.length]!;
    return { name: sec.title, total: sec.questions, seen: Math.round(sec.questions * p.seen), mastery: p.mastery };
  });
  const weakest = [...sections].sort((x, y) => x.mastery - y.mastery)[0]!;
  const reserve = Math.round(sample.total * EXPOSURE_RULES.RESERVE_FRACTION);
  return (
    <section id="inside" aria-labelledby="inside-h" className="on-night scroll-mt-16 bg-ls-night text-ls-paper">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr] lg:py-28`}>
        <div className="text-ls-dim">
          <Field no="02">Inside</Field>
        </div>
        <div>
          <h2 id="inside-h" className="w-cond max-w-[18ch] text-[52px] font-extrabold uppercase leading-[0.9] sm:text-[76px] lg:text-[96px]">
            Open it and it already knows <span className="text-ls-mark">what&apos;s next.</span>
          </h2>
          <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-ls-dim">
            One reading, one next set, one mock. No menus to wander. The real layout and Paper{' '}
            {sample.code}&apos;s real sections and question counts; the progress is an example learner&apos;s.
          </p>

          {/* The console */}
          <div className="mt-12 border border-ls-night-rule bg-ls-night-2" role="img" aria-label={`Example of the question bank home screen for Paper ${sample.code}: readiness 61 against a pass mark of 65, a next set of 20 questions, four sections with progress, and a mock exam.`}>
            <div aria-hidden="true">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-ls-night-rule px-5 py-3">
                <span className="plate bg-ls-mark px-2 py-1.5 text-ls-ink">{sample.code}</span>
                <span className="text-[14px] text-ls-dim">{sample.subject}</span>
                <span className="readout ml-auto text-[12px] text-ls-dim">EXAM IN 98 DAYS</span>
              </div>
              <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <div className="flex flex-col items-center gap-3 border-b border-ls-night-rule p-6 lg:border-b-0 lg:border-r">
                  <div className="flex w-full items-baseline justify-between">
                    <span className="plate text-ls-dim">Readiness</span>
                    <span className="readout text-[12px] text-ls-dim">last 7 days</span>
                  </div>
                  <ChartRecorder
                    values={DEMO_WEEK}
                    slots={7}
                    slotLabels={['M', 'T', 'W', 'T', 'F', 'S', 'S']}
                    size={300}
                    tone="night"
                    label="Example readiness trace rising from 47 to 61 over a week."
                  />
                  <p className="w-full text-[15px] text-ls-paper">
                    <span className="readout text-[40px] font-bold leading-none">61</span>
                    <span className="readout text-[14px] text-ls-dim"> / pass 65 · 4 to go</span>
                  </p>
                </div>
                <div className="flex flex-col">
                  <div className="border-b border-ls-night-rule p-6">
                    <p className="plate text-ls-dim">Next set</p>
                    <p className="w-semi mt-3 text-[26px] font-bold leading-tight">
                      20 questions on {weakest.name.replace(/^[A-Z0-9]+\.\s*/, '')}
                    </p>
                    <p className="readout mt-2 text-[13px] text-ls-dim">14 never seen · 6 due for review</p>
                    <span className="mt-5 inline-flex h-12 items-center gap-3 bg-ls-mark px-5 text-[15px] font-semibold text-ls-ink">
                      Start the set →
                    </span>
                  </div>
                  <div className="flex-1 p-6">
                    <p className="plate text-ls-dim">Sections</p>
                    <ul className="mt-3">
                      {sections.map((s) => (
                        <li key={s.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-ls-night-rule py-3 last:border-b-0">
                          <span className="min-w-0 text-[15px]">
                            {s.name}
                            <span className="readout ml-2 text-[12px] text-ls-dim">{n(s.seen)}/{n(s.total)}</span>
                          </span>
                          <span className={`readout text-[14px] font-semibold ${s.mastery < 65 ? 'text-[rgb(255_120_110)]' : 'text-ls-paper'}`}>{s.mastery}%</span>
                          <span className="col-span-2 flex h-1.5 bg-ls-night-rule">
                            <span className="bg-ls-dim" style={{ width: `${(s.seen / s.total) * 100}%` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-ls-night-rule px-5 py-4 text-[14px]">
                <span className="plate text-ls-dim">Mock</span>
                <span className="text-ls-paper">100 questions, weighted like the real paper. {n(reserve)} of {n(sample.total)} held back that practice never shows you.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 03 HONEST — why the reading can't be gamed
// ---------------------------------------------------------------------------
export function HonestReading({ stats }: { stats: BankStats | null }) {
  const paperTotal = stats?.sample?.total ?? null;
  const seenEx = paperTotal ? Math.round(paperTotal * DEMO_SEEN_SHARE) : null;
  const items = [
    {
      k: 'No repeats',
      h: "You won't see a question twice until you've seen the rest.",
      p: 'The bank remembers every question you have answered, on every device, across every session.',
      demo:
        paperTotal && seenEx ? (
          <span className="readout text-[13px] text-ls-graphite">
            seen <span className="text-ls-ink">{n(seenEx)}</span> · fresh{' '}
            <span className="mark text-ls-ink">{n(paperTotal - seenEx)}</span>
          </span>
        ) : null,
    },
    {
      k: 'The options move',
      h: 'When a question comes back, its answers are in a new order.',
      p: 'You learn the answer, not that it was C. Options like "all of the above" stay where they belong.',
      demo: (
        <span className="readout text-[13px] text-ls-graphite">
          A B C D <span className="text-ls-pen">→</span> C A D B
        </span>
      ),
    },
    {
      k: 'First reads count',
      h: 'Your readiness only believes answers you could not have memorized.',
      p: `A right answer on a question you saw in the last ${EXPOSURE_RULES.FADED_DAYS} days counts for a quarter. A miss always counts in full.`,
      demo: (
        <span className="readout text-[13px] text-ls-graphite">
          cold read <span className="text-ls-ink">×1.00</span> · repeat <span className="text-ls-ink">×{EXPOSURE_RULES.WARM_CORRECT_WEIGHT.toFixed(2)}</span>
        </span>
      ),
    },
    {
      k: 'Mocks you haven’t seen',
      h: `${Math.round(EXPOSURE_RULES.RESERVE_FRACTION * 100)}% of your paper is held back for your mocks.`,
      p: 'Practice never serves those questions, so a mock score is a fair prediction, not a memory test.',
      demo: (
        <span className="readout text-[13px] text-ls-graphite">
          reserve <span className="text-ls-ink">{Math.round(EXPOSURE_RULES.RESERVE_FRACTION * 100)}%</span> · sealed
        </span>
      ),
    },
  ];
  return (
    <section aria-labelledby="honest-h" className="border-t border-ls-ink bg-ls-paper">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr] lg:py-28`}>
        <Field no="03">Honest reading</Field>
        <div>
          <h2 id="honest-h" className="w-cond max-w-[17ch] text-[52px] font-extrabold uppercase leading-[0.9] sm:text-[76px] lg:text-[96px]">
            Built so you <span className="mark">can&apos;t fool yourself.</span>
          </h2>
          <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-ls-graphite">
            Drill the same questions enough and any score looks good. Then the exam asks it
            differently. The bank is built to stop that.
          </p>
          <ol className="mt-12 grid border-t-2 border-ls-ink sm:grid-cols-2">
            {items.map((it, i) => (
              <li
                key={it.k}
                className="flex flex-col gap-3 border-b border-ls-rule py-8 sm:px-0 sm:odd:border-r sm:odd:pr-8 sm:even:pl-8"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="plate">
                    <span className="readout mr-2 text-ls-graphite">{String(i + 1).padStart(2, '0')}</span>
                    {it.k}
                  </span>
                  {it.demo}
                </div>
                <p className="w-semi text-[24px] font-bold leading-[1.12]">{it.h}</p>
                <p className="text-[16px] leading-relaxed text-ls-graphite">{it.p}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 04 PRICE — a ticket, with a tear-off for the exam season
// ---------------------------------------------------------------------------
export function PriceTicket() {
  const monthly = PRICES_CAD.PRACTICE_MONTHLY;
  const season = PRICES_CAD.PRACTICE_QUARTERLY;
  return (
    <section id="price" aria-labelledby="price-h" className="scroll-mt-16 border-t border-ls-ink bg-ls-sheet">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr] lg:py-28`}>
        <Field no="04">Price</Field>
        <div>
          <h2 id="price-h" className="sr-only">Price</h2>
          <div className="grid border-2 border-ls-ink bg-ls-paper lg:grid-cols-[1fr_auto_340px]">
            <div className="p-7 sm:p-10">
              <p className="plate text-ls-graphite">Question bank</p>
              <p className="mt-4 flex items-start gap-1">
                <span className="w-cond mt-3 text-[40px] font-extrabold leading-none">$</span>
                <span className="w-cond text-[150px] font-extrabold leading-[0.8] tracking-[-0.03em] sm:text-[190px]">{monthly}</span>
                <span className="mt-4 text-[17px] font-medium text-ls-graphite">a month</span>
              </p>
              <ul className="mt-8 flex flex-col gap-2.5 text-[17px]">
                <li>Every question for the paper you&apos;re writing</li>
                <li>Unlimited practice, weighted mocks, spaced review</li>
                <li>Switch papers any time, free</li>
                <li>Cancel any time from your account</li>
              </ul>
              <div className="mt-9">
                <LsLink href="/subscribe?plan=monthly" size="xl" arrow>
                  Get the bank
                </LsLink>
              </div>
            </div>
            {/* perforation */}
            <div aria-hidden="true" className="relative hidden w-0 border-l-2 border-dashed border-ls-ink lg:block" />
            <div className="border-t-2 border-dashed border-ls-ink p-7 sm:p-10 lg:border-t-0">
              <p className="plate text-ls-graphite">Exam season</p>
              <p className="mt-4 flex items-baseline gap-2">
                <span className="w-cond text-[72px] font-extrabold leading-none">${season}</span>
                <span className="text-[15px] text-ls-graphite">for 3 months</span>
              </p>
              <p className="readout mt-2 text-[13px] text-ls-graphite">
                ${seasonMonthlyEquivalent()}/mo · saves ${monthly * 3 - season}
              </p>
              <p className="mt-5 text-[16px] leading-relaxed">
                Best if your exam is two or three months out. Same bank, one payment per season.
              </p>
              <div className="mt-6">
                <LsLink href="/subscribe?plan=season" variant="outline" size="md" arrow>
                  Get exam season
                </LsLink>
              </div>
            </div>
          </div>

          <div className="mt-10 max-w-[760px]">
            <p className="plate text-ls-graphite">For comparison</p>
            <dl className="mt-3 border-t border-ls-ink text-[16px]">
              <div className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-4 border-b border-ls-rule py-3">
                <dt>{MARKET_FACTS.pe101.name}, practice exams</dt>
                <dd className="readout">${MARKET_FACTS.pe101.practiceMonthlyPerPaperCad}/mo per paper</dd>
              </div>
              <div className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-4 border-b border-ls-rule py-3">
                <dt>Free question sets</dt>
                <dd className="readout">about {MARKET_FACTS.freeBank.questionsPerClassApprox} per class</dd>
              </div>
              <div className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-4 border-b-2 border-ls-ink py-3 font-semibold">
                <dt>Power Eng Academy question bank</dt>
                <dd className="readout"><span className="mark">${monthly}/mo, switch papers free</span></dd>
              </div>
            </dl>
            <p className="mt-3 text-[13px] text-ls-graphite">Competitor prices checked {MARKET_FACTS.checkedLabel} on their own sites.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 05 ACADEMY — the quiet upsell
// ---------------------------------------------------------------------------
export function AcademyBand() {
  return (
    <section aria-labelledby="academy-h" className="border-t border-ls-ink">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr_1fr] lg:py-24`}>
        <Field no="05">Academy</Field>
        <h2 id="academy-h" className="w-semi max-w-[20ch] text-[34px] font-bold leading-[1.05] sm:text-[44px]">
          When a section won&apos;t move, more questions won&apos;t fix it.
        </h2>
        <div className="flex flex-col gap-5 text-[17px] leading-relaxed text-ls-graphite">
          <p>
            The Academy teaches the paper start to finish: guided lessons from first principles and a
            tutor that works on your weak spots. Access lasts until you pass.
          </p>
          <p className="text-ls-ink">
            Started on the bank? Your last {BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of bank payments come off
            the price, up to ${BANK_UPGRADE_CREDIT.CAP_CAD}.
          </p>
          <div>
            <LsLink href="/courses" variant="quiet">
              See the Academy
            </LsLink>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 06 FAQ
// ---------------------------------------------------------------------------
export const FAQ = [
  {
    q: 'Are these the real exam questions?',
    a: 'The real SOPEEC exam questions are not for sale anywhere. These are exam-style questions written and checked against the SOPEEC syllabus, in the same format and at the same level.',
  },
  {
    q: 'Which papers are covered?',
    a: 'All six 4th and 3rd Class papers: 4A, 4B, 3A1, 3A2, 3B1 and 3B2. One subscription opens the paper you are writing, with every question we have for it, and you can switch to another paper any time for free. The question count for each paper is listed above.',
  },
  {
    q: 'How do I cancel?',
    a: 'Any time, from your account page. You keep access until the end of the period you paid for.',
  },
  {
    q: 'What does the readiness reading mean?',
    a: 'It estimates your mark on the real paper, weighted by how the paper is weighted. It only fully trusts answers you could not have memorized, so it moves slower than other banks. That is the point.',
  },
  {
    q: 'What if I need more than questions?',
    a: `The Academy adds guided lessons and a tutor for your paper. Bank payments from the last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days come off the Academy price, up to $${BANK_UPGRADE_CREDIT.CAP_CAD}.`,
  },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-h" className="border-t border-ls-ink bg-ls-sheet">
      <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[180px_1fr] lg:py-24`}>
        <Field no="06">Questions</Field>
        <div>
          <h2 id="faq-h" className="sr-only">Frequently asked questions</h2>
          <div className="border-t-2 border-ls-ink">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-ls-rule">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[19px] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="readout text-[20px] text-ls-graphite transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-[68ch] pb-6 text-[17px] leading-relaxed text-ls-graphite">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// CLOSER — the last question is the offer
// ---------------------------------------------------------------------------
export function Closer({ stats }: { stats: BankStats | null }) {
  const nextNo = stats ? n(stats.total + 1) : null;
  const opts = [
    { href: '/subscribe?plan=season', t: 'Yes, in the next three months', m: `$${PRICES_CAD.PRACTICE_QUARTERLY} / season` },
    { href: '/subscribe?plan=monthly', t: 'Yes, sooner than that', m: `$${PRICES_CAD.PRACTICE_MONTHLY} / month` },
    { href: '/onboarding', t: "Not sure yet. Show me where I stand", m: 'free check' },
  ];
  return (
    <section aria-labelledby="close-h" className="on-night bg-ls-night text-ls-paper">
      <div className={`${WRAP} py-20 lg:py-28`}>
        <p className="plate text-ls-dim">{nextNo ? `Question ${nextNo}` : 'One last question'}</p>
        <h2 id="close-h" className="w-cond mt-4 max-w-[14ch] text-[56px] font-extrabold uppercase leading-[0.9] sm:text-[84px] lg:text-[110px]">
          Are you writing <span className="text-ls-mark">this year?</span>
        </h2>
        <div className="mt-12 max-w-[820px] border-t border-ls-night-rule">
          {opts.map((o, i) => (
            <Link
              key={o.href}
              href={o.href}
              className="group grid min-h-[76px] grid-cols-[48px_1fr_auto] items-center gap-4 border-b border-ls-night-rule py-4 text-[19px] font-semibold transition-colors hover:bg-ls-night-2 sm:text-[22px]"
            >
              <span className="readout flex h-10 w-10 items-center justify-center border border-ls-dim/60 text-[14px] group-hover:border-ls-mark group-hover:bg-ls-mark group-hover:text-ls-ink">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="group-hover:underline group-hover:decoration-ls-mark group-hover:decoration-2 group-hover:underline-offset-[6px]">{o.t}</span>
              <span className="readout text-[13px] font-medium text-ls-dim">{o.m}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
