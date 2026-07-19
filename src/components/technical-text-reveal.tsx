'use client';

import * as React from 'react';
import { splitEquationChain } from '@/lib/technical-text';
import {
  EquationChainRows,
  TechnicalBlock,
  TechnicalText,
  TT_CHAIN_PANEL_CLASS,
} from '@/components/technical-text';

/**
 * @module components/technical-text-reveal
 * <TechnicalBlockReveal> — the step-reveal variant of <TechnicalBlock> for the
 * WRONG-ANSWER teaching moment only (a correct answer keeps the full block).
 *
 * Pedagogy: when a learner misses and the explanation carries a worked chain,
 * showing the whole derivation at once turns the moment into read-the-answer.
 * Instead the setup line renders alone; the learner works the next move in
 * their head and taps "Next step →" to confirm it — micro retrieval practice
 * at the exact moment of failure. "Show all steps" stays as a quiet escape
 * hatch for anyone who just wants the full derivation.
 *
 * Behavior contract:
 *  - No chain in the text → renders EXACTLY like <TechnicalBlock> (delegates).
 *  - Chain(s): first line (`lead = step₁`) visible; each tap reveals ONE more
 *    line; after the last line both controls disappear. Multiple chains reveal
 *    independently; "Show all steps" opens every chain at once.
 *  - Surrounding prose is always fully visible.
 *  - No animation at all — lines simply appear (prefers-reduced-motion holds
 *    trivially), and nothing moves beyond the new line pushing content down.
 *  - Emits only PHRASING content (span/button), safe inside <p>/<span>.
 *
 * This module is 'use client' (useState); the non-interactive components stay
 * server-component defaults in technical-text.tsx.
 */

const CONTROL_CLASS =
  'inline-flex min-h-[44px] items-center rounded text-label underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

export function TechnicalBlockReveal({ text }: { text: string }) {
  // Keyed on the text so a re-use of the mounted component with different
  // content (rare — feedback surfaces remount per question) resets the reveal.
  return <RevealBody key={text} text={text} />;
}

function RevealBody({ text }: { text: string }) {
  const parts = React.useMemo(() => splitEquationChain(text), [text]);
  /** Revealed step count per chain, keyed by the chain's index in `parts`. */
  const [shown, setShown] = React.useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    parts.forEach((p, i) => {
      if (p.kind === 'chain') init[i] = 1;
    });
    return init;
  });
  /** One-time: the "work it forward" cue leaves at the first tap and never returns. */
  const [interacted, setInteracted] = React.useState(false);

  const firstChainIdx = parts.findIndex((p) => p.kind === 'chain');
  if (firstChainIdx === -1) return <TechnicalBlock text={text} />;

  const revealNext = (i: number, total: number) => {
    setInteracted(true);
    setShown((s) => ({ ...s, [i]: Math.min((s[i] ?? 1) + 1, total) }));
  };
  const revealAll = () => {
    setInteracted(true);
    setShown((s) => {
      const next = { ...s };
      parts.forEach((p, i) => {
        if (p.kind === 'chain') next[i] = p.steps.length;
      });
      return next;
    });
  };

  return (
    <>
      {parts.map((part, i) => {
        if (part.kind !== 'chain') return <TechnicalText key={i} text={part.value} />;
        const visible = Math.min(shown[i] ?? 1, part.steps.length);
        const done = visible >= part.steps.length;
        return (
          <span key={i} className={TT_CHAIN_PANEL_CLASS}>
            {/* Scroll INSIDE this wrapper so the controls below never scroll
                sideways with a wide chain. max-w-full keeps it within the panel. */}
            <span className="block max-w-full overflow-x-auto">
              <EquationChainRows lead={part.lead} steps={part.steps.slice(0, visible)} />
            </span>
            {!done && (
              <span className="flex flex-wrap items-center gap-x-4">
                {i === firstChainIdx && !interacted && (
                  <span className="mt-1.5 w-full text-label text-text-muted">
                    Work it forward — what comes next?
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => revealNext(i, part.steps.length)}
                  className={`${CONTROL_CLASS} font-medium text-accent`}
                >
                  Next step →
                </button>
                <button
                  type="button"
                  onClick={revealAll}
                  className={`${CONTROL_CLASS} text-text-muted hover:text-accent`}
                >
                  Show all steps
                </button>
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}
