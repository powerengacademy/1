'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search, Wrench, FlaskConical, ArrowRight } from 'lucide-react';
import { Button, Card, Eyebrow } from '@/components/ui';
import { EntryCard } from '@/modules/learning/components/code-lookup';
import { CODE_LOOKUP_DATA, type CodeLookupEntry } from '@/data/code-lookup-data';
import { SteamInterpolator } from './steam-interpolator';

/** The real IAPWS-IF97 saturated-steam tables the interpolator operates over
 *  (read-only from the shipped dataset — no property data is invented). */
const STEAM_TABLES = CODE_LOOKUP_DATA.filter(
  (e): e is Extract<CodeLookupEntry, { kind: 'table' }> =>
    e.kind === 'table' && e.id.startsWith('steam-'),
);

/** Real per-kind entry counts for the band's engraved strip. */
const KIND_COUNTS = {
  table: CODE_LOOKUP_DATA.filter((e) => e.kind === 'table').length,
  formula: CODE_LOOKUP_DATA.filter((e) => e.kind === 'formula').length,
  reference: CODE_LOOKUP_DATA.filter((e) => e.kind === 'reference').length,
} as const;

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

/** The flagship calculators still staged as honest SOON slots (roadmap #11).
 *  The Steam-table interpolator has shipped — it renders live above these. */
const CALCULATORS_SOON = [
  { name: 'Boiler efficiency', blurb: 'Output over input, with the show-the-work walkthrough' },
  { name: 'Combustion & excess air', blurb: 'Air-fuel ratios and stack-loss checks' },
  { name: 'PRV capacity', blurb: "Relief sizing against Napier's rule" },
  { name: 'Refrigeration COP & tonnage', blurb: 'Cycle performance from the R-134a table' },
  { name: 'Pump head & NPSH', blurb: 'Suction-side safety margins' },
] as const;

export function BenchClient({ helpHref = '/help' }: { helpHref?: string } = {}) {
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
      {/* THE BENCH BAND — cast iron; the docked instrument is the SEARCH field
          (this room's one primary focus object). */}
      <section aria-labelledby="bench-heading" className="overflow-hidden rounded-2xl bg-iron text-on-iron shadow-lg">
        <div className="p-6 md:p-8">
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            The Instrument Bench — reference
          </p>
          <h1
            id="bench-heading"
            className="mt-3 max-w-[24ch] font-serif text-[28px] font-semibold leading-[1.1] tracking-tight text-on-iron sm:text-[34px] [text-wrap:balance]"
          >
            Tables, formulas, and <em className="not-italic text-accent-bright">the code map</em>.
          </h1>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-on-iron-muted">
            The reference bench a working engineer keeps within reach — searchable, exam-honest,
            and free to use. On exam day you&apos;ll use the real code books; here you build the
            lookup-and-apply skill.
          </p>
          {/* Search — same multi-word matching the in-exam lookup uses. */}
          <div className="relative mt-6 max-w-2xl rounded-xl bg-surface-1 shadow-lg">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search — try 'safety valve'…"
              aria-label="Search the bench"
              className="min-h-[48px] w-full rounded-lg border border-transparent bg-transparent pl-10 pr-4 text-body text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-iron"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
            Search by pressure, component, or code number
          </p>
        </div>
        <dl className="grid grid-cols-1 divide-y divide-on-iron/10 border-t border-on-iron/15 bg-iron-800 sm:grid-cols-3 sm:divide-y-0">
          <BenchStripCell label="Property tables">{KIND_COUNTS.table}</BenchStripCell>
          <BenchStripCell label="Formulas">{KIND_COUNTS.formula}</BenchStripCell>
          <BenchStripCell label="Code references">{KIND_COUNTS.reference}</BenchStripCell>
        </dl>
      </section>

      {groups.length === 0 ? (
        <Card padding="lg" className="flex flex-col items-center gap-3 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-text-muted">
            No matches on the bench
          </p>
          <p className="text-body text-text-secondary">
            No results for &ldquo;{query}&rdquo;. Try a different term — e.g. a pressure, a
            component, or a code number.
          </p>
          <Button type="button" variant="ghost" className="min-h-[44px]" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </Card>
      ) : (
        groups.map((group, index) => (
          <section
            key={group.kind}
            aria-label={KIND_LABELS[group.kind]}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-1 p-5 shadow-card md:p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex flex-col gap-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
                  Drawer 0{index + 1}
                </p>
                <h2 className="font-serif text-h3 font-semibold text-text">{KIND_LABELS[group.kind]}</h2>
              </div>
              <span className="shrink-0 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                {group.entries.length} entr{group.entries.length === 1 ? 'y' : 'ies'}
              </span>
            </div>
            <p className="max-w-prose text-body-sm text-text-secondary">{KIND_SUBS[group.kind]}</p>
            <div className="flex flex-col gap-2">
              {group.entries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} />
              ))}
            </div>
          </section>
        ))
      )}

      {/* Working calculators — the first is LIVE; the rest are honest SOON slots
          (never dead links). */}
      <section aria-label="Working calculators" className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Wrench size={18} aria-hidden="true" className="text-accent" />
          <h2 className="font-serif text-h3 font-semibold text-text">Working calculators</h2>
        </div>
        <p className="max-w-prose text-body-sm text-text-secondary">
          Each calculator shows its work step by step — the worked-example walkthrough, not just an
          answer — and hands you straight into a drill on the same concept. The first is live now;
          the rest are in the forge.
        </p>

        {/* LIVE — the Steam-table interpolator. */}
        {STEAM_TABLES.length > 0 && <SteamInterpolator tables={STEAM_TABLES} />}

        {/* SOON — the remaining flagship calculators, honest slots. */}
        <div className="mt-1 flex items-center gap-2">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-text-muted">
            Next off the bench
          </h3>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-micro uppercase tracking-label text-text">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            In the forge — soon
          </span>
        </div>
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
          {/* helpHref: /help is auth-gated — the public /tools route passes a
              mailto so an anonymous visitor is never bounced to /login. */}
          <Link
            href={helpHref}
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

/** Engraved readout cell for the bench band strip (ControlBand recipe). */
function BenchStripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-6 py-3.5 sm:[&+&]:border-l sm:[&+&]:border-on-iron/10">
      <dt className="sr-only">{label}</dt>
      <dd className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-iron-muted">
        {label}{' '}
        <span className="font-semibold normal-case tracking-normal text-on-iron">{children}</span>
      </dd>
    </div>
  );
}
