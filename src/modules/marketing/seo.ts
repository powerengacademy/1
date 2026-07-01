import { CONTENT_FACTS, SITE, PRICES_CAD, formatCount } from '@/contracts';
import {
  EXTERNAL_REFERENCE_FEES,
  INCUMBENT_PRICE_PER_PAPER_CAD,
  INCUMBENT_THIRD_CLASS_CAD,
} from '@/modules/payments/pricing';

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
      "Canada's power-engineering academy. Learn from a 5th-class ticket to chief engineer with an instructor and SOPEEC-aligned practice.",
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
 * The canonical FAQ for the landing page. Original copy; framed honestly and
 * with the "not affiliated" transparency line (CLAUDE.md §2, §13). Anchors the
 * price against competing prep providers (~$600+/paper for practice exams + a
 * textbook) without naming or disparaging them — never against a government fee.
 */
export const LANDING_FAQ: readonly FaqEntry[] = [
  {
    question: 'How much does Power Eng Academy cost?',
    answer: `A Paper Pass is $${PRICES_CAD.PAPER_PASS['4th']} for a 4th-class paper or $${PRICES_CAD.PAPER_PASS['3rd']} for a 3rd-class paper — one payment, yours until you pass, with no monthly clock. A Class Pass covers every paper in your class from $${PRICES_CAD.LEVEL_PASS['4th'].toLocaleString()}. Competing prep courses charge upward of $${INCUMBENT_PRICE_PER_PAPER_CAD} per paper for practice exams and a textbook — with no teaching — so a full 3rd Class can run roughly $${INCUMBENT_THIRD_CLASS_CAD.toLocaleString()} there. Prefer to just drill questions? The Practice subscription is $${PRICES_CAD.PRACTICE_MONTHLY}/month. And the first lesson is free, so you can start today.`,
  },
  {
    question: 'Why one payment instead of a cheap monthly plan?',
    answer:
      "A subscription earns more every month you don't pass — its incentives point the wrong way. A Paper Pass is one payment and it's yours until you pass; if you fall short, we reopen your access free. You never pay to fail, and no monthly clock pressures you to sit before you're ready. Cheaper up front isn't cheaper if it's built to keep you paying — and if pure monthly drilling is genuinely all you want, we sell that too. Renting is an option here, never the only door in.",
  },
  {
    question: 'What happens if I fail my exam?',
    answer: `Your access reopens free — a fresh study window, no second payment. We never charge you to fail. Compare the stakes: ABSA's published re-write fee is $${EXTERNAL_REFERENCE_FEES.absaReExamFeePerPaperCad.toFixed(2)} a paper, and the next sitting can be months away. A bad day in the exam hall should cost you a rewrite fee at most — never your prep.`,
  },
  {
    question: 'When should I start?',
    answer:
      "The day your exam date is set. Retention is built by spacing, not cramming — the methods that make this stick need the weeks before your sitting to do their work. Sittings are months apart, so a missed one is months lost. Start free tonight; it costs nothing to begin.",
  },
  {
    question: 'Is Power Eng Academy accredited or affiliated with SOPEEC?',
    answer: SITE.notAffiliatedDisclaimer + ' We align our practice with the published SOPEEC syllabus, but we are an independent academy, not a certifying body.',
  },
  {
    question: 'Which classes can I study?',
    answer: `4th and 3rd Class are live today — every paper, with guided lessons, the full audited question bank, the ${CONTENT_FACTS.examSimQuestions}-question exam simulator, and the Chief. 2nd and 1st Class are in production now, and the full ladder — 5th class through specialty tickets — is the roadmap. We open a class only when it meets the audited standard: depth first, breadth as it is earned. If you are writing 4A through 3B2, we are ready for you now.`,
  },
  {
    question: 'What makes the instructor different from a quiz site?',
    answer: 'It teaches the way a master chief engineer would: one focused question at a time, worked examples, spaced retrieval practice, and every concept tied to the gauge, alarm, or safety consequence you will face on the plant floor. It adapts to what you get wrong.',
  },
  {
    question: "Wouldn't a bigger question bank prepare me better?",
    answer: `Your exam is roughly ${CONTENT_FACTS.examSimQuestions} questions drawn from a defined syllabus — you pass by mastering the syllabus, not by grinding the biggest pile. Volume is cheap to generate and expensive to verify: before you trust a five-figure bank, ask who checked every answer key, and what their ticket was. We hold ours at ${formatCount(CONTENT_FACTS.questionCount)} original questions precisely so every key could be independently audited and the whole bank signed off by a 1st-class chief power engineer. One wrong key silently teaches you the wrong answer until exam day — in a safety-critical trade, a checked question beats ten unchecked ones.`,
  },
  {
    question: 'Can I really pass with an online tool?',
    answer: 'We make no inflated claims. Every question is independently audited, every lesson is written to the real SOPEEC syllabus, and your readiness score is a genuine prediction — not a vanity number. We build the kind of prep we would want ourselves.',
  },
  {
    question: 'Is the AI going to teach me wrong things?',
    answer:
      "The Chief teaches from the audited bank and the 227 guided lessons — it doesn't improvise answer keys. Explanations were written and checked in advance, and every correction ever made to the bank is published, dated, in the open changelog.",
  },
  {
    question: "I've paid for prep before and got burned.",
    answer:
      "That's who the free tier is for. First lesson, real placement, real per-answer teaching — no card, no trial countdown, no email until you've seen your number. Judge the product, then decide.",
  },
  {
    question: 'Why are there no testimonials on this site?',
    answer: 'Because we would have to write them ourselves, and we refuse. We are the new academy in this trade; real reviews take real students through real exam sittings. Learners report their actual exam outcomes inside the platform, and once enough papers have been sat we will publish our true pass rate — whatever the number turns out to be. Until then we show you what can be checked today: an independent answer-key audit, sign-off by a 1st-class chief power engineer, and a first lesson that costs nothing. If we would fake a review, you should not trust our answer keys either.',
  },
];
