import * as React from 'react';
import {
  formatTechnicalText,
  splitEquationChain,
  TT_QTY_CLASS,
  TT_SUB_CLASS,
  TT_SUP_CLASS,
} from '@/lib/technical-text';

/**
 * @module components/technical-text
 * React renderers for the technical-text tokenizer (see lib/technical-text):
 *
 *  - <TechnicalText>  — inline: stems, options, hints, formula strings.
 *  - <TechnicalBlock> — explanation bodies: prose stays inline, worked chains
 *    with ≥2 `=` render as an aligned step block (the wrong-answer teaching
 *    moment gets real worked-solution typography).
 *
 * Server-component friendly (no hooks, no state). Everything emitted is
 * PHRASING content (span/sub/sup only — never div/p), so both components are
 * safe inside <p>, <span> and Callout children without invalid nesting or
 * hydration reparse hazards; the chain block is a span with `block` display.
 *
 * The step-reveal variant for wrong-answer feedback lives in the sibling
 * 'use client' module (technical-text-reveal.tsx) so THIS module stays a
 * server-component default. It reuses EquationChainRows / TT_CHAIN_PANEL_CLASS
 * below — one markup source, the two variants can never drift.
 */

export function TechnicalText({ text, math = false }: { text: string; math?: boolean }) {
  const segments = formatTechnicalText(text, math ? { forceMath: true } : undefined);
  if (segments.length === 1 && segments[0]!.kind === 'text') return <>{text}</>;
  return (
    <>
      {segments.map((seg, i) => {
        switch (seg.kind) {
          case 'sup':
            return (
              <sup key={i} className={TT_SUP_CLASS}>
                {seg.value}
              </sup>
            );
          case 'sub':
            return (
              <sub key={i} className={TT_SUB_CLASS}>
                {seg.value}
              </sub>
            );
          case 'quantity':
            return (
              <span key={i} className={TT_QTY_CLASS}>
                {seg.value}
              </span>
            );
          default:
            return <React.Fragment key={i}>{seg.value}</React.Fragment>;
        }
      })}
    </>
  );
}

/** The chain panel's quiet bordered look — shared with the reveal variant,
 *  which nests its own scroll wrapper so its controls never scroll sideways. */
// max-w-full caps the panel at its container's width so a long, whitespace-nowrap
// equation line scrolls INSIDE the block (with overflow-x-auto) instead of forcing
// the whole callout wider than a phone screen (live report: the worked chain ran
// off the right edge). Flex ancestors that hold this block must also carry min-w-0.
export const TT_CHAIN_PANEL_CLASS =
  'my-2 block max-w-full min-w-0 rounded-md border border-border/70 bg-surface-1 px-3.5 py-2.5';

/**
 * The aligned worked-step ROWS: first line `lead = step₁`, every following
 * line's `=` aligned under the first via a two-column grid, mono +
 * tabular-nums (the instrument-readout voice). Exported for the interactive
 * reveal variant (technical-text-reveal.tsx), which renders the same rows a
 * step at a time.
 */
export function EquationChainRows({ lead, steps }: { lead: string; steps: string[] }) {
  return (
    <span className="grid w-max grid-cols-[auto_auto] gap-x-2 gap-y-1 font-mono text-[0.92em] leading-relaxed tabular-nums text-text">
      <span className="whitespace-nowrap text-right">
        <TechnicalText text={lead} math />
      </span>
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span aria-hidden="true" />}
          <span className="whitespace-nowrap">
            {'= '}
            <TechnicalText text={step} math />
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}

/**
 * The non-interactive chain block: the aligned rows in the quiet panel, with
 * horizontal scroll INSIDE the block on narrow screens — the page never
 * scrolls.
 */
function EquationChain({ lead, steps }: { lead: string; steps: string[] }) {
  return (
    <span className={`${TT_CHAIN_PANEL_CLASS} overflow-x-auto`}>
      <EquationChainRows lead={lead} steps={steps} />
    </span>
  );
}

export function TechnicalBlock({ text }: { text: string }) {
  const parts = splitEquationChain(text);
  if (!parts.some((p) => p.kind === 'chain')) return <TechnicalText text={text} />;
  return (
    <>
      {parts.map((part, i) =>
        part.kind === 'chain' ? (
          <EquationChain key={i} lead={part.lead} steps={part.steps} />
        ) : (
          <TechnicalText key={i} text={part.value} />
        ),
      )}
    </>
  );
}
