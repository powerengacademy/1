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

/**
 * The aligned worked-step block: first line `lead = step₁`, every following
 * line's `=` aligned under the first via a two-column grid. Quiet bordered
 * panel, mono + tabular-nums (the instrument-readout voice), horizontal
 * scroll INSIDE the block on narrow screens — the page never scrolls.
 */
function EquationChain({ lead, steps }: { lead: string; steps: string[] }) {
  return (
    <span className="my-2 block overflow-x-auto rounded-md border border-border/70 bg-surface-1 px-3.5 py-2.5">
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
