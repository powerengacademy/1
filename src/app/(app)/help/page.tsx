import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Button,
} from '@/components/ui';
import { LEGAL } from '@/modules/marketing';
import { LANDING_FAQ } from '@/modules/marketing/seo';

export const metadata: Metadata = {
  title: 'Help & support',
  description: 'Answers to common questions, and how to reach a real person.',
};

export const dynamic = 'force-dynamic';

/** App-specific answers, accurate to what is actually built. General product FAQ
 *  is appended from the shared LANDING_FAQ so the two never drift. */
const APP_FAQ: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'How does "access until you pass" work?',
    answer:
      'A Paper Pass or Class Pass is a one-time purchase — no recurring charge. Your access runs for 6 months, and if your exam falls later we extend it to cover your exam date (up to 9 months) — just tell us the date. If you do not pass, send us your result and we reopen your access, free, for another window, as many times as it takes. It is an access commitment, not a refund, and it does not cover the examiner\'s own fees (e.g. ABSA).',
  },
  {
    question: 'I own more than one paper — does switching between them lose progress?',
    answer:
      'No. Every paper keeps its own progress, mastery, and spaced-repetition review schedule, stored independently. Studying or focusing one paper never changes another. To add a paper, get its Paper Pass from the Pricing page.',
  },
  {
    question: 'Where do I report my real exam result?',
    answer:
      'On your Progress page there is a "Wrote your exam? Tell us how it went." card. Real, verified outcomes from learners are how we earn an honest published pass rate — we never publish a number we have not verified.',
  },
  {
    question: 'How do I manage or cancel my billing?',
    answer:
      'From your Account page. The monthly Practice subscription can be cancelled anytime and keeps working until the end of the current billing period. One-time Paper and Class Passes never recur, so there is nothing to cancel.',
  },
  {
    question: 'How is my study data handled?',
    answer:
      'We enforce row-level security so you can only access your own data, and we never sell your information. See the Privacy Policy for the full PIPEDA detail.',
  },
];

/** The Operations Manual — an iron cover band carrying the ONE action (a real
 *  person), then the numbered FAQ ledger. (Direction A, catalog spec File 6.) */
export default function HelpPage() {
  const faq = [...APP_FAQ, ...LANDING_FAQ];

  return (
    <div className="flex flex-col gap-8">
      {/* MANUAL COVER — the band absorbs the contact card as its clear plate. */}
      <section
        aria-labelledby="help-heading"
        className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg"
      >
        <div className="p-6 md:p-8">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            Help
          </p>
          <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-center">
            <div>
              <h1
                id="help-heading"
                className="max-w-[22ch] font-serif text-[30px] font-semibold leading-[1.08] tracking-tight text-on-iron sm:text-[36px] [text-wrap:balance]"
              >
                Help &amp; <em className="not-italic text-accent-bright">support</em>
              </h1>
              <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">
                A few common questions — and a real person when you need one.
              </p>
            </div>
            {/* Contact clear plate — the page's one action. */}
            <div className="rounded-xl bg-surface-1 p-5 text-text shadow-lg">
              <h2 className="font-serif text-card-h3 font-semibold text-text">
                Still stuck? Email us.
              </h2>
              <p className="mt-1 text-body-sm text-text-secondary">
                We read every message and aim to reply within one business day.
              </p>
              <Button asChild fullWidth className="mt-3">
                <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
              </Button>
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-on-iron/15 bg-iron-800">
          <div className="px-6 py-3.5">
            <dt className="sr-only">Manual entries</dt>
            <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
              Manual entries{' '}
              <span className="font-semibold normal-case tracking-normal text-on-iron">
                {faq.length}
              </span>
            </dd>
          </div>
          <div className="border-l border-on-iron/10 px-6 py-3.5">
            <dt className="sr-only">Reply target</dt>
            <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
              Reply target{' '}
              <span className="font-semibold normal-case tracking-normal text-on-iron">
                1 business day
              </span>
            </dd>
          </div>
        </dl>
        <div aria-hidden="true" className="h-[3px] bg-iron-700">
          <div className="h-full w-full bg-accent-bright" />
        </div>
      </section>

      {/* FAQ — the numbered manual ledger. */}
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline gap-3">
          <h2 className="font-serif text-h3 font-semibold text-text">Frequently asked</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
            {faq.length} entries
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
        <Accordion type="single" collapsible className="flex flex-col gap-2">
          {faq.map((item, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger>
                <span className="flex items-baseline gap-3 text-left">
                  <span aria-hidden="true" className="font-mono text-[11px] font-semibold text-text-muted">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{item.question}</span>
                </span>
              </AccordionTrigger>
              <AccordionContent>{item.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <p className="border-t border-border pt-5 text-body-sm text-text-secondary">
        See also our{' '}
        <Link href="/terms" className="font-medium underline underline-offset-2">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="font-medium underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
