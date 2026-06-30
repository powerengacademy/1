'use client';

import * as React from 'react';
import { GLOSSARY, GLOSSARY_CATEGORIES } from '@/data/glossary';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Searchable, category-grouped glossary list (client island over static data). */
export function GlossaryList() {
  const [q, setQ] = React.useState('');
  const query = q.trim().toLowerCase();
  const filtered = query
    ? GLOSSARY.filter(
        (t) =>
          t.term.toLowerCase().includes(query) ||
          t.definition.toLowerCase().includes(query) ||
          (t.aka ?? []).some((a) => a.toLowerCase().includes(query)),
      )
    : GLOSSARY;
  const groups = GLOSSARY_CATEGORIES.map((cat) => ({
    cat,
    terms: filtered.filter((t) => t.category === cat),
  })).filter((g) => g.terms.length > 0);

  return (
    <div className="flex flex-col gap-8">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search terms (e.g. tubesheet, NPSH, blowdown)…"
        aria-label="Search the glossary"
        className="h-12 w-full rounded-lg border border-border bg-surface-1 px-4 text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      {groups.length === 0 ? (
        <p className="text-body text-text-secondary">
          No terms match “{q}”. Try a shorter word, or{' '}
          <button type="button" onClick={() => setQ('')} className="text-accent underline-offset-2 hover:underline">
            clear the search
          </button>
          .
        </p>
      ) : (
        groups.map(({ cat, terms }) => (
          <section key={cat} className="flex flex-col gap-4">
            <h2 className="font-mono text-eyebrow font-semibold uppercase tracking-label text-accent">{cat}</h2>
            <dl className="flex flex-col divide-y divide-border">
              {terms.map((t) => (
                <div key={t.term} id={slug(t.term)} className="flex flex-col gap-1 py-4 scroll-mt-24">
                  <dt className="font-serif text-h4 font-semibold text-text">
                    {t.term}
                    {t.aka && t.aka.length > 0 && (
                      <span className="ml-2 font-sans text-label font-normal text-text-muted">
                        also: {t.aka.join(', ')}
                      </span>
                    )}
                  </dt>
                  <dd className="max-w-2xl text-body text-text-secondary">{t.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))
      )}
    </div>
  );
}
