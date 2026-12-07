/**
 * Renders a beat's lesson text in the Control Room style: figures as plates, plant-floor
 * notes in grey, exam traps in amber (amber = needs attention), code-style diagrams as plates.
 */
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { BeatText } from '../content';

type HastNode = { type: string; tagName?: string; value?: string; children?: HastNode[] };

function text(n: HastNode | undefined): string {
  if (!n) return '';
  if (n.type === 'text') return n.value ?? '';
  return (n.children ?? []).map(text).join('');
}

function noteKind(n: HastNode | undefined): 'trap' | 'floor' | 'fig' {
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
      <b>{m[1]}</b> {m[2]}
    </figcaption>
  );
}

const components: Components = {
  p({ node, children }) {
    const kids = (node as HastNode | undefined)?.children ?? [];
    const onlyImage = kids.filter((k) => !(k.type === 'text' && !k.value?.trim())).every((k) => k.tagName === 'img');
    if (kids.length && onlyImage) return <>{children}</>;
    return <p>{children}</p>;
  },
  img({ src, alt }) {
    return (
      <figure className="cr-plate">
        <div className="img">
          {/* eslint-disable-next-line @next/next/no-img-element -- textbook plates are static PNGs of varied size */}
          <img src={src ?? ''} alt={alt ?? ''} loading="lazy" />
        </div>
        <Caption alt={alt ?? ''} />
      </figure>
    );
  },
  blockquote({ node, children }) {
    return <div className={`cr-note ${noteKind(node as HastNode | undefined)}`}>{children}</div>;
  },
  a({ children }) {
    return <>{children}</>;
  },
};

export function LessonBody({ beat, showIntro = true }: { beat: BeatText; showIntro?: boolean }) {
  return (
    <div className="cr-prose">
      {showIntro && beat.intro ? (
        <div className="cr-lead">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
            {beat.intro}
          </ReactMarkdown>
        </div>
      ) : null}
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {beat.body}
      </ReactMarkdown>
    </div>
  );
}
