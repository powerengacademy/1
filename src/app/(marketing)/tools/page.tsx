import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Container } from '@/components/ui';
import { SITE } from '@/contracts';
import { BenchClient } from '@/app/(app)/bench/bench-client';
import { absoluteUrl } from '@/modules/marketing';
import { LEGAL } from '@/modules/marketing/legal';

export const metadata: Metadata = {
  title: 'Free Steam Tables & Power Engineering Formulas — The Instrument Bench',
  description:
    'Free, no-signup steam & refrigerant property tables, a searchable power-engineering formula reference, and a map of where every topic lives in the codes. Built for SOPEEC exam prep.',
  alternates: { canonical: absoluteUrl('/tools') },
};

/**
 * PUBLIC Instrument Bench (marketing shell) — the homepage promises "no
 * account, no catch," and /bench lives behind the app's auth gate, so the
 * same BenchClient gets a public home here. Ungated reference = reciprocity
 * trust play + an SEO magnet (the competitor gates their tools behind Pro).
 * Signed-in learners keep /bench inside the app shell; the component is
 * shell-agnostic so both routes serve identical content.
 */
export default function PublicToolsPage() {
  return (
    <Container as="section" className="py-12 sm:py-16">
      {/* mailto, not /help: /help is auth-gated and bounces guests to /login. */}
      <BenchClient helpHref={`mailto:${LEGAL.contactEmail}`} />
      {/* Give-then-ask — the reciprocity page's ONE quiet conversion surface.
          Lives here (not in BenchClient) so the in-app /bench route never
          markets to paying users. */}
      <div className="mt-16 flex flex-col items-center gap-4 text-center">
        <h2 className="font-serif text-h2 font-semibold text-text">
          Take the first lesson free — and feel the difference.
        </h2>
        <Button asChild size="lg">
          <Link href="/onboarding">Start free — no card</Link>
        </Button>
        <p className="max-w-prose text-[14px] text-text-secondary">
          {SITE.notAffiliatedDisclaimer}
        </p>
      </div>
    </Container>
  );
}
