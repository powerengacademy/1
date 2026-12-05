import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Container,
  PipeBand,
} from '@/components/ui';
import { Reveal } from '@/components/marketing';
import { FreeCheckLink } from '@/components/marketing/cta';
import { BankQuote } from '@/components/marketing/bank-quote';
import { BANK_UPGRADE_CREDIT, CONTENT_FACTS, PRICES_CAD, SITE, formatCount } from '@/contracts';
import {
  JsonLd,
  PRICING_FAQ,
  absoluteUrl,
  faqPageJsonLd,
  questionBankJsonLd,
} from '@/modules/marketing';
import { getBankStats } from '@/modules/marketing/bank-stats';
import { CHECKED_SUFFIX, MARKET_FACTS } from '@/modules/marketing/market-facts';
import {
  PRICING_PLANS,
  classPassPrice,
  paperPassPrice,
  seasonMonthlyEquivalent,
} from '@/modules/payments/pricing';
import { PlanCard } from '@/modules/payments/components/plan-card';

/**
 * Pricing (BRAND_V3 §4 pricing order): Free · Question Bank (highlighted) · Exam
 * Season -> exam-date quote -> dated factual comparison -> the Academy band with the
 * bank credit -> FAQ. Every price comes from PRICING_PLANS / PRICES_CAD; every
 * competitor figure from MARKET_FACTS with its check date.
 */
export const revalidate = 3600;

const DESCRIPTION = `The Question Bank is $${PRICES_CAD.PRACTICE_MONTHLY} a month per paper, or $${PRICES_CAD.PRACTICE_QUARTERLY} for a 3-month Exam Season. Switch papers free, cancel from your account. Guided lessons from $${paperPassPrice('4th')} per paper if you need more.`;

export const metadata: Metadata = {
  title: 'Pricing',
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/pricing') },
  openGraph: {
    title: `Pricing · ${SITE.name}`,
    description: DESCRIPTION,
    url: absoluteUrl('/pricing'),
    type: 'website',
  },
};

const pe101 = MARKET_FACTS.pe101;
/** Shown where a competitor's public site didn't let us confirm a feature either way. */
const NC = 'Not confirmed';
const freeBank = MARKET_FACTS.freeBank;

export default async function PricingPage() {
  const stats = await getBankStats();
  const ladder = PRICING_PLANS.filter((p) => p.group === 'free' || p.group === 'bank');
  const academy = PRICING_PLANS.filter((p) => p.group === 'academy');
  const teams = PRICING_PLANS.find((p) => p.group === 'teams');
  const season = Math.round(seasonMonthlyEquivalent());

  const ourQuestions = stats
    ? `${formatCount(stats.byClass['4th'] ?? 0)} for 4th class, ${formatCount(stats.byClass['3rd'] ?? 0)} for 3rd`
    : 'Every 4th and 3rd class paper';

  const rows: { label: string; ours: string; pe101: string; free: string }[] = [
    {
      label: 'Price',
      ours: `$${PRICES_CAD.PRACTICE_MONTHLY}/mo per paper, or $${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months`,
      pe101: `CA$${pe101.practiceMonthlyPerPaperCad}/mo per paper`,
      free: 'Free',
    },
    { label: 'Questions', ours: ourQuestions, pe101: 'Not published', free: `About ${freeBank.questionsPerClassApprox} per class` },
    { label: 'Explanation on every question', ours: 'Yes, right and wrong answers', pe101: NC, free: 'Yes' },
    {
      label: 'Timed mocks',
      ours: `${CONTENT_FACTS.examSimQuestions} questions, weighted by section`,
      pe101: '100-question random exams',
      free: NC,
    },
    { label: 'Switching papers', ours: 'Free, any paper', pe101: 'Within a class', free: NC },
    { label: 'Readiness counts first-time answers only', ours: 'Yes (Cold Read)', pe101: NC, free: NC },
  ];

  return (
    <div className="contents">
      <JsonLd data={[questionBankJsonLd(), faqPageJsonLd(PRICING_FAQ)]} />

      {/* 1. The ladder: Free, Question Bank (highlighted), Exam Season. */}
      <section aria-labelledby="pricing-heading" className="bg-bg">
        <Container className="pb-14 pt-10 sm:pt-14">
          <h1
            id="pricing-heading"
            className="max-w-[20ch] font-serif text-[40px] font-bold leading-[1] text-text sm:text-[56px]"
          >
            ${PRICES_CAD.PRACTICE_MONTHLY} a month for the paper you&apos;re writing.
          </h1>
          <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-text-secondary">
            One paper at a time, every question explained, timed mocks included. Switch papers free
            when you move on. Cancel from your account. All prices in CAD.
          </p>
          <div className="mt-10 grid items-stretch gap-5 md:grid-cols-3">
            {ladder.map((plan) => (
              <PlanCard key={plan.id} plan={plan} className={plan.highlighted ? 'md:order-2' : plan.group === 'free' ? 'md:order-1' : 'md:order-3'} />
            ))}
          </div>
        </Container>
      </section>

      {/* 2. Exam-date quote. */}
      <section aria-labelledby="quote-heading" className="border-t border-border bg-surface-1">
        <Container className="grid gap-8 py-14 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
          <div className="flex flex-col gap-4">
            <h2 id="quote-heading" className="max-w-[18ch] font-serif text-[32px] font-bold leading-[1.02] text-text sm:text-[40px]">
              Monthly or Exam Season? Depends on your date.
            </h2>
            <p className="max-w-[52ch] text-[16px] leading-relaxed text-text-secondary">
              Exam Season is ${PRICES_CAD.PRACTICE_QUARTERLY} for 3 months, about ${season} a month. That
              only saves you money if you&apos;d use all 3. Put in your exam date and we&apos;ll tell
              you which is cheaper, even when it&apos;s the one that makes us less.
            </p>
          </div>
          <BankQuote idPrefix="pricing-quote" />
        </Container>
      </section>

      {/* 3. Factual, dated comparison. */}
      <section aria-labelledby="compare-heading" className="bg-bg">
        <Container className="py-14 sm:py-16">
          <h2 id="compare-heading" className="font-serif text-[32px] font-bold leading-[1.02] text-text sm:text-[40px]">
            Side by side
          </h2>
          <div className="mt-8 overflow-x-auto rounded-lg border border-border bg-surface-1">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <caption className="sr-only">Question Bank compared with other SOPEEC practice options</caption>
              <thead>
                <tr className="border-b border-border bg-surface-2 align-bottom">
                  <th scope="col" className="w-[26%] px-4 py-3 font-medium text-text-muted">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col" className="border-t-[6px] border-t-hivis px-4 py-3 font-serif text-[18px] font-bold text-text">
                    {SITE.name} Question Bank
                  </th>
                  <th scope="col" className="px-4 py-3 font-serif text-[18px] font-bold text-text-secondary">
                    {pe101.name} practice exams
                  </th>
                  <th scope="col" className="px-4 py-3 font-serif text-[18px] font-bold text-text-secondary">
                    Free banks ({freeBank.name})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.label} className="align-top">
                    <th scope="row" className="px-4 py-3.5 font-medium text-text">{r.label}</th>
                    <td className="bg-hivis/10 px-4 py-3.5 font-semibold text-text">{r.ours}</td>
                    <td className="px-4 py-3.5 text-text-secondary">{r.pe101}</td>
                    <td className="px-4 py-3.5 text-text-secondary">{r.free}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 max-w-[80ch] text-[13px] leading-relaxed text-text-muted">
            Other providers&apos; details are from their public websites, {CHECKED_SUFFIX}. &ldquo;Not confirmed&rdquo; means
            we couldn&apos;t confirm it there, not that they don&apos;t offer it. Prices change; check
            with them before you buy.
          </p>
        </Container>
      </section>

      {/* 4. The Academy band: per paper / per class, credit explained. */}
      <section id="academy" aria-labelledby="academy-heading" className="scroll-mt-20 bg-iron text-on-iron">
        <PipeBand label="Academy" tone="iron" className="border-b border-iron-700" />
        <Container className="py-14 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
            <div className="flex flex-col gap-4">
              <h2 id="academy-heading" className="max-w-[18ch] font-serif text-[32px] font-bold leading-[1.02] text-white sm:text-[40px]">
                When questions aren&apos;t enough
              </h2>
              <p className="max-w-[54ch] text-[16px] leading-relaxed text-on-iron">
                The Academy teaches your paper from first principles: guided lessons in order, and a
                tutor on the objectives you keep missing. One payment. Access stays open until you
                pass, and if you fail, show us the result and we reopen it free.
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-lg border border-iron-700 bg-iron-800 p-5">
              <p className="text-[16px] font-semibold text-white">Already paying for the bank?</p>
              <p className="text-[15px] leading-relaxed text-on-iron">
                Everything you paid for it in the last {BANK_UPGRADE_CREDIT.WINDOW_DAYS} days comes off
                the Academy price, up to ${BANK_UPGRADE_CREDIT.CAP_CAD}. The bank subscription it
                replaces stops at the end of its current period, so you never pay for both.
              </p>
              <p className="font-mono text-[13px] tabular-nums text-on-iron-muted">
                e.g. 3A2 Academy ${paperPassPrice('3rd')} − ${PRICES_CAD.PRACTICE_MONTHLY * 2} paid over two months = $
                {(paperPassPrice('3rd') ?? 0) - PRICES_CAD.PRACTICE_MONTHLY * 2}
              </p>
            </div>
          </div>
          <div className="mt-10 grid items-stretch gap-5 md:grid-cols-2">
            {academy.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </div>
          <table className="mt-6 w-full max-w-xl text-left">
            <caption className="mb-2 text-left font-mono text-[11px] uppercase tracking-[0.12em] text-on-iron-muted">
              Academy prices by class, one payment
            </caption>
            <thead>
              <tr className="border-b border-iron-700 text-[13px] text-on-iron-muted">
                <th scope="col" className="py-2 pr-4 font-medium">Class</th>
                <th scope="col" className="py-2 pr-4 font-medium">One paper</th>
                <th scope="col" className="py-2 font-medium">Whole class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-iron-700 font-mono tabular-nums">
              {(['4th', '3rd'] as const).map((cls) => (
                <tr key={cls}>
                  <th scope="row" className="py-3 pr-4 font-sans text-[15px] font-semibold text-white">{cls} class</th>
                  <td className="py-3 pr-4 text-[17px] text-white">${paperPassPrice(cls)}</td>
                  <td className="py-3 text-[17px] text-white">${classPassPrice(cls).toLocaleString('en-CA')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {teams && (
            <p className="mt-10 border-t border-iron-700 pt-6 text-[15px] text-on-iron">
              Getting a crew ticketed? {teams.name} seats come with progress reporting and one bill.{' '}
              <Link
                href="mailto:teams@powerengacademy.com?subject=Team%20seats"
                className="font-semibold text-white underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent-bright"
              >
                {teams.cta}
              </Link>
            </p>
          )}
        </Container>
      </section>

      {/* 5. FAQ + close. */}
      <section aria-labelledby="pricing-faq-heading" className="bg-surface-1">
        <Container className="grid gap-8 py-14 sm:py-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
          <h2 id="pricing-faq-heading" className="font-serif text-[32px] font-bold leading-[1.02] text-text sm:text-[40px] lg:sticky lg:top-24 lg:self-start">
            Money questions
          </h2>
          <Accordion type="single" collapsible className="flex flex-col gap-2">
            {PRICING_FAQ.map((item, i) => (
              <AccordionItem key={item.question} value={`pfaq-${i}`}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>{item.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Container>
      </section>

      <section aria-labelledby="pricing-close" className="border-t border-border bg-bg">
        <Reveal standalone variant="engrave">
          <Container className="flex flex-col items-start gap-4 py-14 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <h2 id="pricing-close" className="font-serif text-[28px] font-bold leading-tight text-text">
                Not sure yet? Start with the free check.
              </h2>
              <p className="text-[15px] text-text-secondary">
                A readiness number on your paper before you pay anything. {SITE.notAffiliatedDisclaimer}
              </p>
            </div>
            <FreeCheckLink />
          </Container>
        </Reveal>
      </section>
    </div>
  );
}
