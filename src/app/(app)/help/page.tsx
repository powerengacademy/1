import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Card,
  SectionHeading,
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

export default function HelpPage() {
  const faq = [...APP_FAQ, ...LANDING_FAQ];

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow="Help"
        title="Help & support"
        sub="A few common questions — and a real person when you need one."
      />

      {/* Contact a real person. */}
      <Card padding="lg" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-card-h3 font-semibold text-text">Still stuck? Email us.</h2>
          <p className="text-body text-text-secondary">
            We read every message and aim to reply within one business day.
          </p>
        </div>
        <Button asChild className="sm:shrink-0">
          <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
        </Button>
      </Card>

      {/* FAQ. */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-display-2 font-semibold text-text">Frequently asked</h2>
        <Accordion type="single" collapsible className="flex flex-col gap-2">
          {faq.map((item, i) => (
            <AccordionItem key={i} value={`faq-${i}`}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>{item.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <p className="text-body-sm text-text-secondary">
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
