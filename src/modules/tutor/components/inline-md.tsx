import * as React from 'react';
import { renderToString } from 'katex';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

/**
 * TWO render paths for the Chief's chat bubbles, chosen by whether the bubble is
 * still actively streaming tokens:
 *
 *  1. SETTLED messages → TutorMarkdown: the same battle-tested react-markdown +
 *     remark-math + remark-gfm + rehype-katex pipeline the lesson bodies use
 *     (lesson-runner/lesson-reader). It renders EVERYTHING the Chief emits —
 *     inline `$…$` and display `$$…$$` math, `#`/`##` headers, **bold**,
 *     *italic*, `code`, and `-`/`*`/`1.` lists — exactly like lesson content,
 *     styled compact to fit a chat bubble.
 *
 *  2. The ACTIVELY-STREAMING bubble → renderInlineMd: a lightweight, streaming-
 *     safe custom pass. Re-parsing the whole doc through react-markdown on every
 *     rAF flush is O(n²) on a long message, so mid-stream we handle only the
 *     inline spans (`$…$`, `$$…$$`, **bold**, *italic*, `code`) with a single
 *     regex. Streaming-safe by construction: an unclosed marker simply doesn't
 *     match and renders as raw text until its closing pair arrives — the same
 *     reason a lone `$` stays literal. Block markdown (headers/lists) is NOT
 *     handled here; the bubble settles into the full react-markdown render the
 *     instant streaming ends, so a couple seconds of raw `#`/`-` on the growing
 *     bubble is acceptable — raw MATH is not, which is why inline `$…$` is added
 *     to the streaming pass.
 */

// $$display$$ | $inline$ | **bold** | `code` | *italic*. Inline $…$ borrows the
// pandoc / remark-math rule to dodge prose false-positives (esp. price pairs):
//   • the opening `$` is NOT followed by whitespace,
//   • the closing `$` is NOT preceded by whitespace,
//   • the closing `$` is NOT followed by a digit  → "$5 and $9" stays literal,
//   • no `$` or newline inside, and content is length-capped so a stray
//     unmatched `$` far downstream can't swallow a paragraph.
// (The settled path uses remark-math, which applies the same convention, so the
// streaming and settled renders agree on what is and isn't inline math.)
// The inline `$` alternative additionally guards `(?![\s$])` so it never fires
// on a `$$` display delimiter (matched by the first alternative, or left literal
// when unclosed) and never on `$ ` prose — and requires ≥1 content char.
const INLINE =
  /\$\$([\s\S]+?)\$\$|\$(?![\s$])([^$\n]{1,200}?)(?<!\s)\$(?![\d])|\*\*([^*]+?)\*\*|`([^`\n]+?)`|\*([^*\n]+?)\*/g;

/**
 * Bounded LRU memo for KaTeX output. renderToString is by far the most
 * expensive step in this renderer, and the same expressions recur across a
 * session (the model restates the governing formula while teaching; the
 * streaming bubble re-parses its whole content on every flush). A Map keeps
 * insertion order, so refreshing an entry on hit (delete + set) and evicting
 * the first key on overflow gives least-recently-used behavior for free.
 * 128 entries of KaTeX html (~1-5 KB each) keeps the cache well under ~1 MB.
 *
 * The key is `${displayMode}:${latex}` — inline and display renders of the same
 * latex produce DIFFERENT html (block vs inline layout), so they must not share
 * a cache slot.
 */
const MATH_CACHE_MAX = 128;
const mathCache = new Map<string, string>();

function katexHtml(latex: string, displayMode: boolean): string {
  const cacheKey = `${displayMode ? 'd' : 'i'}:${latex}`;
  const cached = mathCache.get(cacheKey);
  if (cached !== undefined) {
    // Refresh recency so a formula in active use never falls off the end.
    mathCache.delete(cacheKey);
    mathCache.set(cacheKey, cached);
    return cached;
  }
  const html = renderToString(latex, { throwOnError: false, displayMode });
  mathCache.set(cacheKey, html);
  if (mathCache.size > MATH_CACHE_MAX) {
    const oldest = mathCache.keys().next().value;
    if (oldest !== undefined) mathCache.delete(oldest);
  }
  return html;
}

function renderMath(latex: string, key: number, displayMode: boolean): React.ReactNode {
  const html = katexHtml(latex.trim(), displayMode);
  return (
    <span
      key={key}
      // Display math gets its own block; inline math flows in the sentence.
      className={displayMode ? 'my-1 block overflow-x-auto' : 'inline'}
      // eslint-disable-next-line react/no-danger -- katex.renderToString output only, `trust` left at its safe default (false)
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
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
      out.push(renderMath(m[1], key++, true));
    } else if (m[2] !== undefined) {
      out.push(renderMath(m[2], key++, false));
    } else if (m[3] !== undefined) {
      out.push(
        <strong key={key++} className="font-semibold">
          {m[3]}
        </strong>,
      );
    } else if (m[4] !== undefined) {
      out.push(
        <code key={key++} className="rounded bg-surface-2 px-1 font-mono text-[0.92em]">
          {m[4]}
        </code>,
      );
    } else if (m[5] !== undefined) {
      out.push(<em key={key++}>{m[5]}</em>);
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * The SETTLED-message renderer: the lesson-body markdown pipeline, restyled to
 * sit inside a chat bubble. Compact headings, tight list spacing, and the
 * bubble's existing prose typography — never the full lesson-reading scale.
 *
 * Deliberately no rehypeTechnicalText pass (unlike the lesson body): the Chief
 * already emits proper `$…$` math, and the chat bubble's prose doesn't carry the
 * plain-text calc chains that pass exists to prettify.
 */
export function TutorMarkdown({ text }: { text: string }): React.ReactElement {
  return (
    <div className="flex flex-col gap-2 leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p>{children}</p>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em>{children}</em>,
          code: ({ children }) => (
            <code className="rounded bg-surface-2 px-1 font-mono text-[0.92em]">{children}</code>
          ),
          ul: ({ children }) => (
            <ul className="flex flex-col gap-1 pl-5 [&>li]:list-disc">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="flex flex-col gap-1 pl-5 [&>li]:list-decimal">{children}</ol>
          ),
          li: ({ children }) => <li className="marker:text-text-muted">{children}</li>,
          // Chat headers stay modest — a bubble is not a lesson page. All levels
          // collapse to one compact, semibold, slightly-larger line.
          h1: ({ children }) => <h3 className="text-[1.05em] font-semibold">{children}</h3>,
          h2: ({ children }) => <h3 className="text-[1.05em] font-semibold">{children}</h3>,
          h3: ({ children }) => <h3 className="text-[1.05em] font-semibold">{children}</h3>,
          h4: ({ children }) => <h4 className="font-semibold">{children}</h4>,
          h5: ({ children }) => <h5 className="font-semibold">{children}</h5>,
          h6: ({ children }) => <h6 className="font-semibold">{children}</h6>,
          a: ({ children, href }) => (
            <a href={href} className="text-accent underline-offset-2 hover:underline">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[0.95em]">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="border-b border-border">{children}</thead>,
          th: ({ children }) => <th className="px-2 py-1 text-left font-semibold">{children}</th>,
          td: ({ children }) => (
            <td className="border-t border-border/60 px-2 py-1 align-top">{children}</td>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
