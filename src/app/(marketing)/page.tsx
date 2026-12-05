import type { Metadata } from 'next';
import { PRICES_CAD, SITE } from '@/contracts';
import {
  JsonLd,
  absoluteUrl,
  faqPageJsonLd,
  organizationJsonLd,
  questionBankJsonLd,
  websiteJsonLd,
} from '@/modules/marketing';
import { getBankStats } from '@/modules/marketing/bank-stats';
import { HeroQuiz } from '@/components/logsheet/landing/hero-quiz';
import {
  AcademyBand,
  BankLedger,
  Closer,
  FAQ,
  Faq,
  HonestReading,
  InsidePreview,
  PriceTicket,
} from '@/components/logsheet/landing/sections';
import { LsLink } from '@/components/logsheet/ls-link';

/**
 * Home — LOGSHEET (docs/DESIGN_LOGSHEET.md). Bank-first conversion page.
 * Order: try it (hero quiz) → what it is (ledger) → see inside → why it's honest →
 * price → the Academy (quiet upsell) → FAQ → the last question is the offer.
 * The v3 page is archived at workbench/archive/landing-v3/page.tsx.
 */
export const revalidate = 3600;

const DESCRIPTION = `Exam-style practice questions for every 4th and 3rd Class power engineering paper, every answer explained, with a readiness reading you can't fake. $${PRICES_CAD.PRACTICE_MONTHLY} a month, switch papers free.`;

export const metadata: Metadata = {
  title: { absolute: `${SITE.name} · Power engineering exam question bank` },
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/') },
  openGraph: {
    title: `The power engineering question bank · ${SITE.name}`,
    description: DESCRIPTION,
    url: absoluteUrl('/'),
    siteName: SITE.name,
    type: 'website',
  },
};

export default async function HomePage() {
  const stats = await getBankStats();
  
  return (
    <div className="contents">
      <JsonLd
        data={[
          organizationJsonLd(),
          websiteJsonLd(),
          questionBankJsonLd(),
          faqPageJsonLd(FAQ.map((f) => ({ question: f.q, answer: f.a }))),
        ]}
      />

      <section aria-labelledby="hero-h" className="bg-ls-paper">
        <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-8 lg:px-8 lg:pb-28 lg:pt-10">
          {/* Compact masthead: the QUESTION below is the hero, so it must clear the fold. */}
          <div className="mb-8 grid items-end gap-6 border-b-2 border-ls-ink pb-6 lg:grid-cols-[1fr_auto] lg:gap-12">
            <h1
              id="hero-h"
              className="w-cond text-[44px] font-extrabold uppercase leading-[0.88] tracking-[-0.005em] [text-wrap:balance] sm:text-[60px] lg:text-[70px]"
            >
              The question bank for your <span className="mark">power engineering</span> ticket.
            </h1>
            <div className="flex flex-col gap-4 lg:max-w-[330px] lg:pb-1">
              <p className="text-[17px] leading-relaxed text-ls-graphite">
                All six 4th and 3rd Class papers.{' '}
                {stats
                  ? `${stats.perPaper.min.toLocaleString('en-CA')} to ${stats.perPaper.max.toLocaleString('en-CA')} exam-style questions per paper`
                  : 'Exam-style questions for each paper'}
                , every answer explained. Try one below, no sign-up.
              </p>
              <LsLink
                href="/subscribe?plan=monthly"
                arrow
                meta={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`}
                className="self-start"
              >
                Get the bank
              </LsLink>
            </div>
          </div>
          <HeroQuiz />
        </div>
      </section>

      <BankLedger stats={stats} />
      <InsidePreview stats={stats} />
      <HonestReading stats={stats} />
      <PriceTicket />
      <AcademyBand />
      <Faq />
      <Closer stats={stats} />
    </div>
  );
}
