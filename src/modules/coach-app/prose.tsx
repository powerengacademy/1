/**
 * Lesson text: figures become lit plates, plant-floor notes sit in grey, exam traps in
 * amber (amber = needs attention), code-style diagrams in a plate of their own.
 */
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { BeatText } from './content';

type HastNode = { type: string; tagName?: string; value?: string; children?: HastNode[] };

function text(n: HastNode | undefined): string {
  if (!n) return '';
  if (n.type === 'text') return n.value ?? '';
  return (n.children ?? []).map(text).join('');
}

function calloutKind(n: HastNode | undefined): 'trap' | 'floor' | 'fig' {
  const t = text(n).trim().toLowerCase();
  if (t.includes('exam trap')) return 'trap';
  if (t.startsWith('figure') || t.startsWith('exam focus')) return 'fig';
  return 'floor';
}

function Caption({ alt }: { alt: string }) {
  const m = alt.match(/^(Figure\s+\d+)\s*[–—·:-]\s*(.+)$/i);
  if (!m) return <figcaption>{alt}</figcaption>;
  return (
    <figcaption>
      <b>{m[1]}</b>
      <span>{m[2]}</span>
    </figcaption>
  );
}

const components: Components = {
  p({ node, children }) {
    const kids = (node as HastNode | undefined)?.children ?? [];
    const real = kids.filter((k) => !(k.type === 'text' && !k.value?.trim()));
    if (real.length && real.every((k) => k.tagName === 'img')) return <>{children}</>;
    return <p>{children}</p>;
  },
  img({ src, alt }) {
    return (
      <figure className="plate">
        <div className="frame">
          {/* eslint-disable-next-line @next/next/no-img-element -- textbook plates: static PNGs of varied size */}
          <img src={src ?? ''} alt={alt ?? ''} loading="lazy" decoding="async" />
        </div>
        <Caption alt={alt ?? ''} />
      </figure>
    );
  },
  blockquote({ node, children }) {
    return <div className={`callout callout-${calloutKind(node as HastNode | undefined)}`}>{children}</div>;
  },
  a({ children }) {
    return <>{children}</>;
  },
  h1: ({ children }) => <h3 className="t-head">{children}</h3>,
  h2: ({ children }) => <h3 className="t-head">{children}</h3>,
  h3: ({ children }) => <h3 className="t-head">{children}</h3>,
};

export function Prose({ beat, intro = false }: { beat: BeatText; intro?: boolean }) {
  return (
    <div className="prose">
      {intro && beat.intro ? (
        <div className="lead">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{beat.intro}</ReactMarkdown>
        </div>
      ) : null}
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{beat.body}</ReactMarkdown>
    </div>
  );
}
