import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui';
import { IronMasthead } from '@/components/marketing/iron-masthead';
import { JsonLd, absoluteUrl } from '@/modules/marketing';
import { GLOSSARY } from '@/data/glossary';
import { GlossaryList } from './glossary-list';

export const metadata: Metadata = {
  title: 'Power engineering glossary',
  description:
    'Plain-language definitions of power-plant and boiler-room terms — firetube vs watertube, tubesheet, NPSH, blowdown, MAWP, deaerator, superheater, and more — for SOPEEC 4th- and 3rd-class power-engineering students.',
  alternates: { canonical: absoluteUrl('/glossary') },
};

// Static reference content; revalidate daily.
export const revalidate = 86400;

export default function GlossaryPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: 'Power Engineering Glossary',
    description: 'Plain-language definitions of common power-engineering terms.',
    hasDefinedTerm: GLOSSARY.map((t) => ({
      '@type': 'DefinedTerm',
      name: t.term,
      description: t.definition,
    })),
  };
  return (
    <div className="contents">
      <IronMasthead
        eyebrow="Reference"
        title="Power engineering glossary"
        sub="Plain-language definitions of the jargon that trips up newcomers — so a term in a lesson never stops you cold. Built for SOPEEC 4th- and 3rd-class students."
      />
      <Container className="flex flex-col gap-10 py-12">
        <GlossaryList />
      {/* Coldest SEO traffic routes to BELIEF first (/#sample); the pricing line
          stays for readers further along. */}
      <div className="flex flex-col gap-1.5">
        <p className="text-label text-text-muted">
          New to the trade?{' '}
          <Link href="/#sample" className="text-accent underline-offset-2 hover:underline">
            Try a sample question
          </Link>
          .
        </p>
        <p className="text-label text-text-muted">
          Studying for your ticket?{' '}
          <Link href="/pricing" className="text-accent underline-offset-2 hover:underline">
            See the plans
          </Link>
          .
        </p>
      </div>
        <JsonLd data={jsonLd} />
      </Container>
    </div>
  );
}
