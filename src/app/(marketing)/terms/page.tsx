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
  const blocks = body.split('\n\n');
  const out: React.ReactNode[] = [];
  let items: string[] = [];
  const flush = (idx: number) => {
    if (items.length === 0) return;
    const captured = items;
    items = [];
    out.push(
      <ul key={`${key}-ul-${idx}`}>
        {captured.map((l, j) => (
          <li key={j}>{inline(l.replace(/^\s*-\s+/, ''))}</li>
        ))}
      </ul>,
    );
  };
  blocks.forEach((block, i) => {
    const lines = block.split('\n');
    const isList = lines.length > 0 && lines.every((l) => l.trim().startsWith('- '));
    if (isList) {
      // Merge consecutive list blocks (Section 26 separates its bullets with blank lines)
      // into ONE <ul>, so the clickwrap checklist isn't rendered as seven 1-item lists.
      items.push(...lines);
    } else {
      flush(i);
      out.push(<p key={`${key}-${i}`}>{inline(block)}</p>);
    }
  });
  flush(blocks.length);
  return out;
}

/** Slugify a legal heading ("7. No Affiliation; …" → "no-affiliation-"…) for anchors. */
function slugifyHeading(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SECTIONS = TERMS_SECTIONS.map((s) => ({ id: slugifyHeading(s.heading), heading: s.heading }));

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      lastUpdated={TERMS_EFFECTIVE}
      intro={`These terms govern your use of ${LEGAL.brand} (the "Service"). Please read them carefully — by creating an account or making a purchase, you agree to them.`}
      sections={SECTIONS}
    >
      {TERMS_SECTIONS.map((s) => (
        <section key={s.heading} id={slugifyHeading(s.heading)} className="scroll-mt-24">
          <h2>{s.heading}</h2>
          {renderBody(s.body, s.heading)}
        </section>
      ))}
    </LegalPage>
  );
}
