import * as React from 'react';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/legal-page';
import { absoluteUrl, LEGAL } from '@/modules/marketing';
import { TERMS_EFFECTIVE, TERMS_SECTIONS } from '@/modules/marketing/terms-content';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `The terms that govern your use of ${LEGAL.brand}.`,
  alternates: { canonical: absoluteUrl('/terms') },
};

/** Inline markdown: **bold** only (the legal text uses no other inline marks). */
function inline(text: string): React.ReactNode {
  return text.split(/\*\*/).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : <React.Fragment key={i}>{part}</React.Fragment>,
  );
}

/** Block markdown: paragraphs split on blank lines; a block of "- " lines becomes a list. */
function renderBody(body: string, key: string): React.ReactNode {
  return body.split('\n\n').map((block, i) => {
    const lines = block.split('\n');
    const isList = lines.length > 0 && lines.every((l) => l.trim().startsWith('- '));
    if (isList) {
      return (
        <ul key={`${key}-${i}`}>
          {lines.map((l, j) => (
            <li key={j}>{inline(l.replace(/^\s*-\s+/, ''))}</li>
          ))}
        </ul>
      );
    }
    return <p key={`${key}-${i}`}>{inline(block)}</p>;
  });
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      lastUpdated={TERMS_EFFECTIVE}
      intro={`These terms govern your use of ${LEGAL.brand} (the "Service"). Please read them carefully — by creating an account or making a purchase, you agree to them.`}
    >
      {TERMS_SECTIONS.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          {renderBody(s.body, s.heading)}
        </section>
      ))}
    </LegalPage>
  );
}
