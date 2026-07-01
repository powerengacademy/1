'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search, Wrench, FlaskConical, ArrowRight } from 'lucide-react';
import { Card, Eyebrow, SectionHeading } from '@/components/ui';
import { EntryCard } from '@/modules/learning/components/code-lookup';
import { CODE_LOOKUP_DATA, type CodeLookupEntry } from '@/data/code-lookup-data';

/**
 * The Instrument Bench — the Tools zone's real surface (roadmap #11/#12).
 * Ships TODAY with what already exists in verified-flagged data
 * (code-lookup-data.ts): searchable steam/refrigerant property tables, the
 * formula reference, and the "where to find it" code map — the same content
 * the in-exam CodeLookup serves, given a full-page home so it's studyable
 * outside the exam. The working calculators are laid out as honest SOON
 * slots (roadmap law: every future feature gets a real slot, never a dead
 * link) so the bench reads complete on day one.
 */

const KIND_LABELS: Record<CodeLookupEntry['kind'], string> = {
  table: 'Property tables',
  formula: 'Formula reference',
  reference: 'Where to find it in the codes',
};

const KIND_SUBS: Record<CodeLookupEntry['kind'], string> = {
  table:
    'Original tables from the public-domain IAPWS-IF97 standard — practise the lookup-and-interpolate skill you will use on exam day.',
  formula:
    'Every formula with its variables, units, and the exam trap to watch for.',
  reference:
    'Original navigational maps of the CSA/ASME landscape — which code, which section, and how to use it. We never reproduce the code text itself.',
};

/** The flagship calculators, staged as honest SOON slots (roadmap #11). */
const CALCULATORS_SOON = [
  { name: 'Steam-table interpolator', blurb: 'Between-row properties without hand arithmetic' },
  { name: 'Boiler efficiency', blurb: 'Output over input, with the show-the-work walkthrough' },
  { name: 'Combustion & excess air', blurb: 'Air-fuel ratios and stack-loss checks' },
  { name: 'PRV capacity', blurb: "Relief sizing against Napier's rule" },
  { name: 'Refrigeration COP & tonnage', blurb: 'Cycle performance from the R-134a table' },
  { name: 'Pump head & NPSH', blurb: 'Suction-side safety margins' },
] as const;

export function BenchClient() {
  const [query, setQuery] = React.useState('');

  const groups = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched =
      q === ''
        ? CODE_LOOKUP_DATA
        : CODE_LOOKUP_DATA.filter((entry) => {
            const haystack = [entry.title, ...entry.tags].join(' ').toLowerCase();
            return q.split(/\s+/).every((word) => haystack.includes(word));
          });
    const order: CodeLookupEntry['kind'][] = ['table', 'formula', 'reference'];
    return order
      .map((kind) => ({ kind, entries: matched.filter((e) => e.kind === kind) }))
      .filter((g) => g.entries.length > 0);
  }, [query]);

  return (
    <div className="flex flex-col gap-10 pb-16">
      <div className="flex flex-col gap-4">
        <SectionHeading
          as="h1"
          eyebrow="The Instrument Bench"
          title="Tables, formulas, and the code map"
          sub="The reference bench a working engineer keeps within reach — searchable, exam-honest, and free to use. On exam day you'll use the real code books; here you build the lookup-and-apply skill."
        />
        {/* Search — same multi-word matching the in-exam lookup uses. */}
        <div className="relative max-w-xl">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search — 'saturated steam 1000 kPa', 'safety valve', 'B31.1'…"
            aria-label="Search the bench"
            className="min-h-[48px] w-full rounded-lg border border-border-strong bg-surface-1 pl-10 pr-4 text-body text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      {groups.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-body text-text-secondary">
            No results for &ldquo;{query}&rdquo;. Try a different term — e.g. a pressure, a
            component, or a code number.
          </p>
        </Card>
      ) : (
        groups.map((group) => (
          <section key={group.kind} aria-label={KIND_LABELS[group.kind]} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="font-serif text-h3 font-semibold text-text">{KIND_LABELS[group.kind]}</h2>
              <p className="max-w-prose text-body-sm text-text-secondary">{KIND_SUBS[group.kind]}</p>
            </div>
            <div className="flex flex-col gap-2">
              {group.entries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} />
              ))}
            </div>
          </section>
        ))
      )}

      {/* Working calculators — real nav slots, honest SOON states (never dead links). */}
      <section aria-label="Working calculators" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Wrench size={18} aria-hidden="true" className="text-accent" />
          <h2 className="font-serif text-h3 font-semibold text-text">Working calculators</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-micro uppercase tracking-label text-text">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            In the forge — soon
          </span>
        </div>
        <p className="max-w-prose text-body-sm text-text-secondary">
          Each calculator will show its work step by step — the worked-example walkthrough, not just
          an answer — and hand you straight into a drill on the same concept.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CALCULATORS_SOON.map((c) => (
            <Card key={c.name} variant="dashed" padding="md" className="flex flex-col gap-1">
              <span className="font-mono text-label uppercase tracking-label text-text-muted">
                Calculator
              </span>
              <h3 className="text-body font-semibold text-text">{c.name}</h3>
              <p className="text-body-sm text-text-secondary">{c.blurb}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Jurisdiction navigator — SOON slot with an honest interim path. */}
      <section aria-label="Jurisdiction navigator">
        <Card padding="lg" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical size={18} aria-hidden="true" className="text-accent" />
            <Eyebrow>Jurisdiction &amp; certification navigator</Eyebrow>
          </div>
          <p className="max-w-prose text-body text-text-secondary">
            Pick your province — ABSA, TSSA, Technical Safety BC, TSASK, or Manitoba — and get the
            booking process, certificate ladder, and reference-code editions for your exact
            regulator. In the forge now; until it lands, your provincial regulator&rsquo;s official
            site is the authoritative source for fees and sitting dates.
          </p>
          <Link
            href="/help"
            className="inline-flex min-h-[44px] w-fit items-center gap-2 font-medium text-accent underline underline-offset-4"
          >
            Questions about your jurisdiction? Ask us
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
      </section>

      {/* IP + honesty disclaimer — same stance as the in-exam tool. */}
      <p className="max-w-prose text-[12px] leading-relaxed text-text-muted">
        Our own original tables, formulas, and code maps. Physical constants are public-domain
        thermodynamic facts (IAPWS-IF97); we never reproduce CSA/ASME text. On exam day you&rsquo;ll
        use the actual code books — this bench trains the skill of finding and applying what they
        contain.
      </p>
    </div>
  );
}
