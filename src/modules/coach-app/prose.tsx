/**
 * Lesson text: figures become lit plates, plant-floor notes sit in grey, exam traps in
 * amber (amber = needs attention), code-style diagrams in a plate of their own.
 */
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { type BeatText } from './content';
import { usePaper } from './paper-provider';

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

/* ------------------------------------------------------------------ teaching in steps */

type BlockKind = 'text' | 'visual' | 'callout';
const STEP_WORDS = 50;

/** Markdown blocks (blank-line separated, code fences kept whole). */
function blocks(md: string): { kind: BlockKind; md: string; words: number }[] {
  const out: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const line of md.split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && !line.trim()) {
      if (cur.length) out.push(cur.join('\n'));
      cur = [];
    } else cur.push(line);
  }
  if (cur.length) out.push(cur.join('\n'));
  // A long bulleted list splits between items into ~STEP_WORDS pieces (an item keeps its lines).
  const pieces = out.flatMap((b) => {
    if (!/^- /.test(b.trim()) || b.split(/\s+/).length <= STEP_WORDS * 1.3) return [b];
    const items: string[] = [];
    for (const line of b.split('\n')) {
      if (/^- /.test(line) || !items.length) items.push(line);
      else items[items.length - 1] += '\n' + line;
    }
    const groups: string[] = [];
    let g: string[] = [];
    let w = 0;
    for (const it of items) {
      if (g.length && w >= STEP_WORDS) { groups.push(g.join('\n')); g = []; w = 0; }
      g.push(it);
      w += it.split(/\s+/).length;
    }
    if (g.length) groups.push(g.join('\n'));
    return groups;
  });
  return pieces.map((b) => {
    const t = b.trim();
    const kind: BlockKind = /^```/.test(t) || /^!\[/.test(t) ? 'visual' : /^>/.test(t) ? 'callout' : 'text';
    return { kind, md: b, words: kind === 'text' ? t.split(/\s+/).length : 0 };
  });
}

/**
 * A topic taught in short steps (worked through one at a time, not a wall of text): about
 * 50 words of text a step; a figure or diagram starts a step of its own with the text that
 * explains it; a plant-floor note or exam focus stays with what it comments on.
 */
export function lessonSteps(beat: BeatText, withIntro = false): string[] {
  const steps: string[][] = [];
  let cur: string[] = [];
  let words = 0;
  let visual = false;
  let lastKind: BlockKind | null = null;
  const close = () => {
    if (cur.length) steps.push(cur);
    cur = [];
    words = 0;
    visual = false;
    lastKind = null;
  };
  for (const b of blocks(beat.body)) {
    if (b.kind === 'visual' && cur.length && !visual) close();
    // Text past ~50 words, or a plant-floor note / exam trap after a full step, starts the next step.
    if (b.kind !== 'visual' && cur.length && words >= STEP_WORDS && !(b.kind === 'callout' && lastKind === 'callout')) close();
    cur.push(b.md);
    words += b.words;
    lastKind = b.kind;
    if (b.kind === 'visual') visual = true;
  }
  close();
  // A scrap of a list left over (under ~25 words, not a note of its own) rejoins the step before.
  const merged: string[][] = [];
  for (const st of steps) {
    const w = st.join(' ').split(/\s+/).length;
    if (merged.length && w < 25 && !/^>/.test(st[0]!.trim())) merged[merged.length - 1]!.push(...st);
    else merged.push(st);
  }
  const out = merged.map((x) => x.join('\n\n'));
  return withIntro && beat.intro ? [beat.intro, ...out] : out;
}

/** The steps revealed so far; the newest slides in. The first step of an intro reads as a lead. */
export function StepProse({ steps, shown, introFirst = false }: { steps: string[]; shown: number; introFirst?: boolean }) {
  const { course } = usePaper();
  return (
    <div className="prose steps">
      {steps.slice(0, shown).map((md, i) => (
        <section key={i} className={`step ${i === shown - 1 && i > 0 ? 'step-new' : ''} ${introFirst && i === 0 ? 'lead' : ''}`} data-step={i + 1}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{md}</ReactMarkdown>
        </section>
      ))}
    </div>
  );
}

/**
 * The figures a question names ("According to Figure 2 ..."). In a daily session the lesson
 * comes first, but in a run, an exam or a review the question stands alone, so it carries its
 * own figure. Looked up in the question's topic first, then anywhere in the course.
 */
export function QuestionFigures({ questionId }: { questionId: string }) {
  const { beatText, course, questionById, questionText } = usePaper();
  const stem = questionText(questionId)?.stem ?? '';
  const nums = [...new Set([...stem.matchAll(/\bFig(?:ure|\.)\s*(\d+)/gi)].map((m) => m[1]!))];
  if (!nums.length) return null;
  const own = beatText(questionById(questionId)?.beatId ?? '')?.figures ?? [];
  const all = [own, ...course.beats.map((b) => beatText(b.id)?.figures ?? [])].flat();
  const figs = nums.flatMap((n) => {
    const f = all.find((x) => new RegExp(`^Figure\\s+${n}\\b`, 'i').test(x.caption));
    return f ? [f] : [];
  });
  if (!figs.length) return null;
  return (
    <div className="q-figs">
      {figs.map((f) => (
        <figure key={f.src} className="plate">
          <div className="frame">
            {/* eslint-disable-next-line @next/next/no-img-element -- textbook plates: static PNGs of varied size */}
            <img src={f.src} alt={f.caption} decoding="async" />
          </div>
          <Caption alt={f.caption} />
        </figure>
      ))}
    </div>
  );
}
