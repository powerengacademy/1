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
    // max-w-3xl: rows, dividers, and definitions share one measure — full-width
    // dividers beside 672px text left a blank right third at 1440 (audit).
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search terms (e.g. tubesheet, NPSH, blowdown)…"
          aria-label="Search the glossary"
          className="h-12 w-full rounded-lg border border-border bg-surface-1 px-4 text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {/* Instrument readout — announced so filtering is audible to AT. */}
        <p
          aria-live="polite"
          className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted"
        >
          {filtered.length} term{filtered.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Category jump ledger — hidden while a search narrows the list. */}
      {!query && (
        <nav aria-label="Jump to category" className="flex flex-wrap gap-x-5 gap-y-1">
          {groups.map(({ cat }) => (
            <a
              key={cat}
              href={`#cat-${slug(cat)}`}
              className="inline-flex min-h-[36px] items-center font-mono text-[11px] uppercase tracking-label text-text-secondary transition-colors hover:text-text"
            >
              {cat}
            </a>
          ))}
        </nav>
      )}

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
          <section key={cat} id={`cat-${slug(cat)}`} className="flex scroll-mt-24 flex-col gap-4">
            <h2 className="font-mono text-eyebrow font-semibold uppercase tracking-label text-accent">{cat}</h2>
            <dl className="flex flex-col divide-y divide-border">
              {terms.map((t) => (
                <div
                  key={t.term}
                  id={slug(t.term)}
                  className="group relative flex scroll-mt-24 flex-col gap-1 py-4 sm:pl-4"
                >
                  {/* Hover heat tick — transform-only, matches the blog ledger. */}
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 hidden h-full w-[3px] origin-top scale-y-0 bg-accent transition-transform duration-200 group-hover:scale-y-100 sm:block"
                  />
                  <dt className="font-serif text-h4 font-semibold text-text">
                    {t.term}
                    {t.aka && t.aka.length > 0 && (
                      <span className="ml-2 font-sans text-label font-normal text-text-muted">
                        also: {t.aka.join(', ')}
                      </span>
                    )}
                  </dt>
                  <dd className="text-body text-text-secondary">{t.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))
      )}
    </div>
  );
}
