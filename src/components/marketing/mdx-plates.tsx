import * as React from 'react';

/**
 * MDX plates — the engraved-logbook treatments for plain markdown elements,
 * passed to MDXRemote's components map. Authors write normal markdown
 * (blockquote, hr, table); the plates do the rest. All server components.
 */

/** blockquote → the iron pull-quote plate. */
export function PullQuotePlate(props: React.BlockquoteHTMLAttributes<HTMLQuoteElement>) {
  return (
    <blockquote
      {...props}
      className="my-8 overflow-hidden rounded-xl bg-iron px-6 py-5 font-serif text-[22px] not-italic leading-snug text-on-iron [&_p]:m-0 [&_p]:text-on-iron"
    >
      <span aria-hidden="true" className="mb-4 block h-[3px] w-10 rounded-full bg-danger" />
      {props.children}
    </blockquote>
  );
}

/** hr → a quiet engraved divider with a centre heat tick. */
export function EngravedDivider() {
  return (
    <div aria-hidden="true" className="my-10 flex items-center justify-center">
      <span className="relative block h-[3px] w-10 rounded-full bg-border">
        <span className="absolute left-1/2 top-0 h-[3px] w-[6px] -translate-x-1/2 rounded-full bg-danger" />
      </span>
    </div>
  );
}

/** table → a ledger table in a scroll guard. */
export function LedgerTable(props: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="my-6 overflow-x-auto">
      <table
        {...props}
        className="w-full border-collapse font-mono text-[14px] [&_td]:border-b [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_th]:border-b [&_th]:border-border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left"
      />
    </div>
  );
}

/** The components map handed to MDXRemote. */
export const MDX_PLATES = {
  blockquote: PullQuotePlate,
  hr: EngravedDivider,
  table: LedgerTable,
} as const;
