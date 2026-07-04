import * as React from 'react';
import { renderToString } from 'katex';

/**
 * Minimal inline-markdown renderer for the Chief's chat bubbles: $$math$$,
 * **bold**, *italic*, and `code` only — no block elements, no HTML. The bubble
 * already preserves newlines (whitespace-pre-wrap), so text nodes pass through
 * as-is. Streaming-safe by construction: an unclosed marker simply doesn't
 * match and renders as raw text until its closing pair arrives — the same
 * reason $$...$$ is the ONLY math delimiter handled (a lone "$" is common and
 * ambiguous mid-stream, e.g. quoting a price; TUTOR_FORMATTING in prompts.ts
 * is what keeps the model itself to this one convention).
 *
 * Math renders via katex.renderToString directly — not react-markdown +
 * rehype-katex (used for the static, whole-document lesson bodies) — because
 * this custom regex pass is what makes partial/streaming input safe: an
 * in-flight "$$v^2 = u" with no closing pair yet just doesn't match, exactly
 * like an unclosed ** or `. A markdown-AST pipeline re-parses the whole
 * document appropriately for static content but has no equivalent "not closed
 * yet, leave it as text" behavior mid-stream.
 */

const INLINE = /\$\$([\s\S]+?)\$\$|\*\*([^*]+?)\*\*|`([^`\n]+?)`|\*([^*\n]+?)\*/g;

function renderMath(latex: string, key: number): React.ReactNode {
  const html = renderToString(latex.trim(), { throwOnError: false, displayMode: true });
  // eslint-disable-next-line react/no-danger -- katex.renderToString output only, `trust` left at its safe default (false)
  return <span key={key} className="my-1 block overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function renderInlineMd(text: string): React.ReactNode {
  if (!text.includes('*') && !text.includes('`') && !text.includes('$')) return text;
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    if (m[1] !== undefined) {
      out.push(renderMath(m[1], key++));
    } else if (m[2] !== undefined) {
      out.push(
        <strong key={key++} className="font-semibold">
          {m[2]}
        </strong>,
      );
    } else if (m[3] !== undefined) {
      out.push(
        <code key={key++} className="rounded bg-surface-2 px-1 font-mono text-[0.92em]">
          {m[3]}
        </code>,
      );
    } else if (m[4] !== undefined) {
      out.push(<em key={key++}>{m[4]}</em>);
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
