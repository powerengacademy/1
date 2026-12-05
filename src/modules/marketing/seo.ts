import { BANK_UPGRADE_CREDIT, CONTENT_FACTS, PAPER_CODES, SITE, PRICES_CAD } from '@/contracts';
import { paperPassPrice, classPassPrice, seasonMonthlyEquivalent } from '@/modules/payments/pricing';
import { CHECKED_SUFFIX, MARKET_FACTS } from './market-facts';

/**
 * @module modules/marketing/seo
 * Pure schema.org JSON-LD builders for the marketing surfaces. These return
 * plain serialisable objects (no React, no DOM) so they are trivially unit
 * tested and can be embedded via a <script type="application/ld+json"> tag.
 *
 * Reference: https://schema.org — Organization, FAQPage, BlogPosting, WebSite.
 */

/** True for any host that must NEVER appear in a production canonical/og:url. */
function isNonPublicHost(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?/i.test(url);
}

/**
 * The canonical absolute site URL, honouring a configured public site URL.
 *
 * HARD SEO GUARD (CLAUDE.md §2): in production we must never emit a localhost /
 * loopback origin as canonical, og:url, or JSON-LD @id — a single such URL in the
 * served <head> can de-index the real powerengacademy.com. So in production, if
 * NEXT_PUBLIC_SITE_URL is missing OR points at a loopback host, we fall back to
 * the real SITE.url. In development we honour the env value (localhost is fine).
 */
export function siteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && (!fromEnv || isNonPublicHost(fromEnv))) {
    return SITE.url.replace(/\/+$/, '');
  }
  return (fromEnv ?? SITE.url).replace(/\/+$/, '');
}

/** Build an absolute URL for a path on the marketing site. */
export function absoluteUrl(path = '/'): string {
  const base = siteUrl();
  if (!path.startsWith('/')) return `${base}/${path}`;
  return `${base}${path}`;
}

/** schema.org Organization — the brand identity node (CLAUDE.md §2, §5 SEO). */
export function organizationJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${siteUrl()}/#organization`,
    name: SITE.name,
    url: siteUrl(),
    description:
      'SOPEEC-style question bank, timed mocks and an honest readiness score for 4th and 3rd class power engineering papers, with guided lessons for anyone who needs more than questions.',
    slogan: SITE.tagline,
    areaServed: 'CA',
    disclaimer: SITE.notAffiliatedDisclaimer,
  };
}

/** schema.org WebSite node, paired with the Organization for sitelinks search. */
export function websiteJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl()}/#website`,
    name: SITE.name,
    url: siteUrl(),
    publisher: { '@id': `${siteUrl()}/#organization` },
    inLanguage: 'en-CA',
  };
}

/** A single FAQ entry (question + plain-text answer). */
export interface FaqEntry {
  question: string;
  answer: string;
}

/** schema.org FAQPage from a list of Q&A entries (rich-result eligible). */
export function faqPageJsonLd(entries: readonly FaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((e) => ({
      '@type': 'Question',
      name: e.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: e.answer,
      },
    })),
  };
}

/** Metadata describing a blog post, used to build BlogPosting JSON-LD. */
export interface BlogPostingInput {
  title: string;
  description: string;
  slug: string;
  datePublished: string;
  author: string;
  tags?: readonly string[];
}

/** schema.org BlogPosting for an individual article. */
export function blogPostingJsonLd(post: BlogPostingInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    url: absoluteUrl(`/blog/${post.slug}`),
    datePublished: post.datePublished,
    keywords: post.tags && post.tags.length > 0 ? post.tags.join(', ') : undefined,
    author: { '@type': 'Person', name: post.author },
    publisher: { '@id': `${siteUrl()}/#organization` },
    inLanguage: 'en-CA',
  };
}

/**
 * schema.org Product for the Question Bank with both published Offers (monthly and
 * the 3-month Exam Season). Prices come from PRICES_CAD so the structured data can
 * never disagree with the page.
 */
export function questionBankJsonLd(): Record<string, unknown> {
  const offer = (name: string, price: number, months: number) => ({
    '@type': 'Offer',
    name,
    price: price.toFixed(2),
    priceCurrency: 'CAD',
    availability: 'https://schema.org/InStock',
    url: absoluteUrl('/pricing'),
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: price.toFixed(2),
      priceCurrency: 'CAD',
      billingDuration: `P${months}M`,
      unitText: months === 1 ? 'month' : `${months} months`,
    },
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${siteUrl()}/#question-bank`,
    name: `${SITE.name} Question Bank`,
    description: `Verified SOPEEC-style practice questions for one paper at a time (${PAPER_CODES.join(', ')}), every answer explained, ${CONTENT_FACTS.examSimQuestions}-question timed mocks weighted by section, and a readiness score that trusts first-time answers over repeats.`,
    brand: { '@id': `${siteUrl()}/#organization` },
    category: 'Exam preparation',
    offers: [
      offer('Question Bank, monthly', PRICES_CAD.PRACTICE_MONTHLY, 1),
      offer('Question Bank, Exam Season', PRICES_CAD.PRACTICE_QUARTERLY, PRICES_CAD.PRACTICE_QUARTERLY_MONTHS),
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* FAQ copy. BRAND_V3 §3 voice: plain, specific, no em dashes, no superlatives. */
/* Every competitor figure carries its check date (MARKET_FACTS).               */
/* -------------------------------------------------------------------------- */

const pe101 = MARKET_FACTS.pe101;
const freeBank = MARKET_FACTS.freeBank;

const FAQ_AFFILIATION: FaqEntry = {
  question: 'Are you part of SOPEEC, ABSA or my provincial safety authority?',
  answer: `No. ${SITE.notAffiliatedDisclaimer} That includes ABSA, TSSA, Technical Safety BC and TSASK. We write to the published SOPEEC syllabus and weight our mocks the way it weights the paper, but your certificate comes from your jurisdiction, never from us.`,
};

const FAQ_HOW_CLOSE: FaqEntry = {
  question: 'How close is this to the real exam?',
  answer: `Same format: multiple choice, objective by objective, from the published SOPEEC syllabus. A mock is ${CONTENT_FACTS.examSimQuestions} questions on the clock, weighted by section like the real paper, and you get no feedback until you submit. These are our own questions, not leaked exam questions. Nobody outside the exam board has those.`,
};

const FAQ_PRICE: FaqEntry = {
  question: 'What does it cost?',
  answer: `The Question Bank is $${PRICES_CAD.PRACTICE_MONTHLY} a month for one paper, or $${PRICES_CAD.PRACTICE_QUARTERLY} for a 3-month Exam Season (about $${Math.round(seasonMonthlyEquivalent())} a month). The free check costs nothing and needs no card. For comparison, ${pe101.name} lists its practice exams at CA$${pe101.practiceMonthlyPerPaperCad} a month per paper (${CHECKED_SUFFIX}).`,
};

const FAQ_CANCEL: FaqEntry = {
  question: 'Can I cancel?',
  answer:
    "Any time, from your account. It stops at the end of the period you've paid for and you keep access until then. No phone call, no retention form.",
};

const FAQ_SWITCH: FaqEntry = {
  question: 'I pass this paper and move to the next one. Do I pay again?',
  answer:
    'No. Switch papers from your account and the bank moves with you, free, right away. Your progress on the old paper stays saved in case you go back to it.',
};

const FAQ_COLD_READ: FaqEntry = {
  question: 'What is Cold Read?',
  answer:
    "It's how we count your readiness number. An answer counts in full the first time you see a question, or once enough time has passed that you've likely forgotten it. A right answer on a question you saw recently counts for a quarter; a wrong one always counts in full. Mocks come from questions held back from your practice. Memorizing the bank barely moves the number, so when it says you're ready, it means it.",
};

const FAQ_FAIL: FaqEntry = {
  question: 'What if I fail?',
  answer: `Your section scores show where it went wrong. Keep drilling for the next sitting, or if the same objectives keep beating you, move up to the Academy: guided lessons and a tutor for your paper, access until you pass, and if you fail, show us the result and we reopen it free. Up to $${BANK_UPGRADE_CREDIT.CAP_CAD} of your last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of bank payments comes off the Academy price.`,
};

const FAQ_FREE_BANKS: FaqEntry = {
  question: 'There are free question banks. Why pay?',
  answer: `Use them. ${freeBank.name}, for one, has about ${freeBank.questionsPerClassApprox} free questions per class (${CHECKED_SUFFIX}). Ours has hundreds to over a thousand per paper, every answer has a worked explanation, the mocks are full length and timed, and the readiness number trusts fresh answers over repeats. Take the free check and judge it yourself.`,
};

const FAQ_PAPERS: FaqEntry = {
  question: 'Which papers do you cover?',
  answer: `${PAPER_CODES.join(', ')}. That is every paper of 4th and 3rd class. 2nd and 1st class are not available yet, and we will not sell them until they are.`,
};

const FAQ_NO_TESTIMONIALS: FaqEntry = {
  question: 'Where are the reviews and the pass rate?',
  answer:
    "We're new, and we won't write reviews ourselves. Learners report their real exam results inside the app. Once enough papers have been sat, we'll publish the pass rate, whatever it turns out to be.",
};

const FAQ_ACADEMY: FaqEntry = {
  question: 'Do I need the Academy?',
  answer: `Most people won't. The bank is enough when you know the material and need reps. The Academy is for when one objective keeps catching you: guided lessons and a tutor for your paper, from $${paperPassPrice('4th')} per paper or $${classPassPrice('4th')} for all of 4th class, one payment. If you've been paying for the bank, up to $${BANK_UPGRADE_CREDIT.CAP_CAD} of your last ${BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of payments comes off, and the bank subscription stops at the end of its period so you never pay for both.`,
};

const FAQ_SEASON: FaqEntry = {
  question: 'Monthly or Exam Season?',
  answer: `Same bank either way, so it comes down to how many months you need. At 3 months out, Exam Season is $${PRICES_CAD.PRACTICE_QUARTERLY} against $${PRICES_CAD.PRACTICE_MONTHLY * 3} monthly. At 4 months, monthly is cheaper: $${PRICES_CAD.PRACTICE_MONTHLY * 4} against $${PRICES_CAD.PRACTICE_QUARTERLY * 2} for two Seasons. Put in your exam date and the quote does the sum for you.`,
};

/** The landing page FAQ: the real objections, in the order people raise them. */
export const LANDING_FAQ: readonly FaqEntry[] = [
  FAQ_AFFILIATION,
  FAQ_HOW_CLOSE,
  FAQ_PRICE,
  FAQ_FREE_BANKS,
  FAQ_COLD_READ,
  FAQ_CANCEL,
  FAQ_SWITCH,
  FAQ_FAIL,
  FAQ_NO_TESTIMONIALS,
];

/** The pricing page FAQ: money questions first. */
export const PRICING_FAQ: readonly FaqEntry[] = [
  FAQ_SEASON,
  FAQ_CANCEL,
  FAQ_SWITCH,
  FAQ_ACADEMY,
  FAQ_FREE_BANKS,
  FAQ_PAPERS,
  FAQ_AFFILIATION,
];
