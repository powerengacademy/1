'use client';

import * as React from 'react';
import { X, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { TechnicalText } from '@/components/technical-text';
import { CODE_LOOKUP_DATA, type CodeLookupEntry } from '@/data/code-lookup-data';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CodeLookupProps {
  /** Controlled open state (used by exam runner to show/hide). */
  open: boolean;
  onClose: () => void;
}

type KindGroup = {
  kind: CodeLookupEntry['kind'];
  label: string;
  entries: CodeLookupEntry[];
};

// ---------------------------------------------------------------------------
// Search helpers
// ---------------------------------------------------------------------------

function search(query: string): KindGroup[] {
  const q = query.trim().toLowerCase();

  const matched: CodeLookupEntry[] =
    q === ''
      ? CODE_LOOKUP_DATA
      : CODE_LOOKUP_DATA.filter((entry) => {
          const haystack = [entry.title, ...entry.tags].join(' ').toLowerCase();
          // Support multi-word partial match: every word in query must appear
          return q.split(/\s+/).every((word) => haystack.includes(word));
        });

  const kindOrder: CodeLookupEntry['kind'][] = ['table', 'formula', 'reference'];
  const kindLabels: Record<CodeLookupEntry['kind'], string> = {
    table: 'Tables',
    formula: 'Formulas',
    reference: 'Where to find it',
  };

  return kindOrder
    .map((kind) => ({
      kind,
      label: kindLabels[kind],
      entries: matched.filter((e) => e.kind === kind),
    }))
    .filter((g) => g.entries.length > 0);
}

// ---------------------------------------------------------------------------
// Sub-renderers
// ---------------------------------------------------------------------------

function TableResult({ entry }: { entry: Extract<CodeLookupEntry, { kind: 'table' }> }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="min-w-full table-auto text-sm">
        <thead>
          <tr className="bg-surface-2">
            {entry.columns.map((col, ci) => (
              <th
                key={ci}
                className={cn(
                  'whitespace-nowrap px-3 py-2 text-left font-medium text-text-secondary',
                  ci === 0 && 'sticky left-0 z-10 bg-surface-2',
                )}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entry.rows.map((row, ri) => (
            <tr key={ri} className={cn('border-t border-border', ri % 2 === 1 && 'bg-surface-1/50')}>
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className={cn(
                    'whitespace-nowrap px-3 py-2 tabular-nums text-text',
                    ci === 0 && 'sticky left-0 z-10 bg-bg font-medium',
                    ri % 2 === 1 && ci === 0 && 'bg-surface-1/50',
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormulaResult({ entry }: { entry: Extract<CodeLookupEntry, { kind: 'formula' }> }) {
  return (
    <div className="space-y-3">
      {/* Formulas/symbols are KNOWN equations — TechnicalText with math forced
          so `^` exponents and P1-style subscripts typeset (most entries are
          already authored with · and unicode and pass through verbatim). */}
      <pre className="overflow-x-auto rounded-md bg-surface-2 px-4 py-3 font-mono text-[15px] leading-relaxed text-text">
        <TechnicalText text={entry.formula} math />
      </pre>
      <ul className="space-y-1">
        {entry.variables.map((v) => (
          <li key={v.symbol} className="flex gap-2 text-sm">
            <code className="shrink-0 font-mono font-semibold text-accent">
              <TechnicalText text={v.symbol} math />
            </code>
            <span className="text-text-secondary">
              — {v.description}
              {v.units ? (
                <span className="ml-1 text-text-secondary/70">(<TechnicalText text={v.units} math />)</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {entry.notes != null && (
        <p className="rounded-md border-l-[3px] border-l-border bg-surface-1 px-3 py-2 text-sm text-text-secondary">
          <TechnicalText text={entry.notes} />
        </p>
      )}
    </div>
  );
}

function ReferenceResult({ entry }: { entry: Extract<CodeLookupEntry, { kind: 'reference' }> }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {entry.code.split('|').map((c) => (
          <span
            key={c}
            className="rounded bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent"
          >
            {c.trim()}
          </span>
        ))}
      </div>
      <p className="text-sm font-medium text-text">{entry.section}</p>
      <p className="text-sm text-text-secondary">{entry.howTo}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Entry card — collapsible
// ---------------------------------------------------------------------------

export function EntryCard({ entry }: { entry: CodeLookupEntry }) {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className="rounded-lg border border-border bg-bg">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
        aria-expanded={expanded}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
              entry.kind === 'table' && 'bg-success/10 text-success-text',
              entry.kind === 'formula' && 'bg-accent/10 text-accent',
              entry.kind === 'reference' && 'bg-warning/10 text-warning-text',
            )}
          >
            {entry.kind === 'table' ? 'Table' : entry.kind === 'formula' ? 'Formula' : 'Ref'}
          </span>
          {/* Full wrap, no clamp (sweep #18 + audit): titles must never hide
              their distinguishing tail — the longest need 3 lines at 375 and
              the row has the vertical room. */}
          <span className="min-w-0 text-sm font-medium text-text">{entry.title}</span>
        </div>
        <svg
          className={cn('h-4 w-4 shrink-0 text-text-secondary transition-transform', expanded && 'rotate-180')}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-border px-4 py-4">
          {entry.kind === 'table' && <TableResult entry={entry} />}
          {entry.kind === 'formula' && <FormulaResult entry={entry} />}
          {entry.kind === 'reference' && <ReferenceResult entry={entry} />}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel inner content (shared between mobile and desktop)
// ---------------------------------------------------------------------------

function PanelContent({ searchRef }: { searchRef: React.RefObject<HTMLInputElement> }) {
  const [query, setQuery] = React.useState('');
  const groups = React.useMemo(() => search(query), [query]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* ---- Header ---- */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
          <DialogTitle className="text-[15px] font-semibold text-text">Code lookup</DialogTitle>
        </div>
        <DialogClose
          className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-1 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Close code lookup"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </DialogClose>
      </div>

      {/* ---- Search ---- */}
      <div className="shrink-0 border-b border-border px-4 py-3">
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a table, formula, or topic (e.g. 'saturated steam 1000 kPa', 'safety valve', 'B31.1')"
          className="w-full rounded-md border border-border bg-surface-1 px-3 py-2.5 text-sm text-text placeholder:text-text-secondary/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {/* ---- Results ---- */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {groups.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">
            No results for &ldquo;{query}&rdquo;. Try a different search term.
          </p>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.kind} aria-label={group.label}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-text-secondary">
                  {group.label}
                </h3>
                <div className="space-y-2">
                  {group.entries.map((entry) => (
                    <EntryCard key={entry.id} entry={entry} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* ---- Disclaimer pinned at bottom ---- */}
      <div className="shrink-0 border-t border-border bg-surface-1 px-4 py-3">
        <p className="text-[11px] leading-relaxed text-text-secondary/80">
          On exam day you&apos;ll use the actual code books. This tool is for practising the
          lookup-and-apply skill — our own tables, formulas, and a map of where each topic lives
          in the codes. We don&apos;t reproduce the codes themselves.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

/**
 * CodeLookup — open-book reference panel for the exam simulator.
 *
 * A SINGLE Radix Dialog node, responsive: a ~90dvh slide-up bottom sheet on
 * phones, a full-height 400px right-hand side panel on desktop. Driving it with
 * the Radix Dialog primitive gives us a real focus trap, aria-modal, Escape,
 * scroll-lock, an inert/aria-hidden background, and return-focus-to-trigger for
 * free — none of which the old hand-rolled role=dialog provided (Tab escaped to
 * the exam behind it, and it rendered two dialog nodes at once).
 *
 * Controlled by `open`/`onClose` from the exam runner. The exam timer is a plain
 * JS interval in the background and keeps running while this is open (open-book).
 */
export function CodeLookup({ open, onClose }: CodeLookupProps) {
  const searchRef = React.useRef<HTMLInputElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        side="bottom"
        hideClose
        aria-label="Code lookup"
        // No separate description element — the disclaimer lives in-panel.
        aria-describedby={undefined}
        // Focus the search input on open rather than the first focusable (the
        // close button), matching the old autoFocus behavior.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          searchRef.current?.focus();
        }}
        className={cn(
          'flex flex-col overflow-hidden bg-bg p-0',
          'h-[90dvh] max-h-[90dvh]',
          // Desktop: re-anchor the bottom sheet into a full-height right panel.
          'lg:inset-y-0 lg:bottom-0 lg:left-auto lg:right-0 lg:top-0',
          'lg:h-full lg:max-h-none lg:w-[400px] lg:max-w-[400px]',
          'lg:rounded-none lg:border-l lg:border-t-0',
        )}
      >
        <PanelContent searchRef={searchRef} />
      </DialogContent>
    </Dialog>
  );
}
