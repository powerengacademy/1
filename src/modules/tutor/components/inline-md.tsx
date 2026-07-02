import * as React from 'react';

/**
 * Minimal inline-markdown renderer for the Chief's chat bubbles: **bold**,
 * *italic*, and `code` only — no block elements, no HTML. The bubble already
 * preserves newlines (whitespace-pre-wrap), so text nodes pass through as-is.
 * Streaming-safe by construction: an unclosed marker simply doesn't match and
 * renders as raw text until its closing pair arrives.
 */

const INLINE = /\*\*([^*]+?)\*\*|`([^`\n]+?)`|\*([^*\n]+?)\*/g;

export function renderInlineMd(text: string): React.ReactNode {
  if (!text.includes('*') && !text.includes('`')) return text;
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    if (m[1] !== undefined) {
      out.push(
        <strong key={key++} className="font-semibold">
          {m[1]}
        </strong>,
      );
    } else if (m[2] !== undefined) {
      out.push(
        <code key={key++} className="rounded bg-surface-2 px-1 font-mono text-[0.92em]">
          {m[2]}
        </code>,
      );
    } else if (m[3] !== undefined) {
      out.push(<em key={key++}>{m[3]}</em>);
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
