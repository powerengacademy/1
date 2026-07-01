import type { Metadata } from 'next';
import { Container } from '@/components/ui';
import { BenchClient } from '@/app/(app)/bench/bench-client';
import { absoluteUrl } from '@/modules/marketing';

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
      <BenchClient />
    </Container>
  );
}
