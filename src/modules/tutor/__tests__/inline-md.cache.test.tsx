import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * The KaTeX LRU cache inside inline-md: renderToString is the expensive step
 * and the same expressions repeat across a session (and across the streaming
 * bubble's re-parses). Kept in its OWN file so the main inline-md suite runs
 * against unmocked katex; the spy here wraps the real implementation, so the
 * rendered output stays real.
 */
vi.mock('katex', async (importOriginal) => {
  const actual = await importOriginal<typeof import('katex')>();
  const real = actual.renderToString ?? actual.default.renderToString;
  return { ...actual, renderToString: vi.fn(real) };
});

import { renderToString } from 'katex';
import { renderInlineMd } from '../components/inline-md';

function html(text: string): string {
  return renderToStaticMarkup(<>{renderInlineMd(text)}</>);
}

const callsWith = (src: string): number =>
  vi.mocked(renderToString).mock.calls.filter(([s]) => s === src).length;

describe('inline-md KaTeX cache', () => {
  it('renders a repeated expression through KaTeX only once, with identical output', () => {
    const src = 'F_{net} = ma_{cache}';
    const first = html(`Newton: $$${src}$$ applies.`);
    expect(first).toContain('class="katex"');
    expect(callsWith(src)).toBe(1);

    const second = html(`Again: $$${src}$$ — same relation.`);
    expect(second).toContain('class="katex"');
    // Cache hit: no second KaTeX render for the same source.
    expect(callsWith(src)).toBe(1);
  });

  it('keys on the trimmed source, so whitespace variants share one entry', () => {
    html('$$  E = mc^2_{ws}  $$');
    html('$$E = mc^2_{ws}$$');
    expect(callsWith('E = mc^2_{ws}')).toBe(1);
  });

  it('is bounded (LRU): old entries evict, recent entries stay cached', () => {
    // Flood well past the 128-entry bound.
    for (let i = 0; i < 200; i++) html(`$$x_{${i}}$$`);

    // Recent entry: still cached.
    expect(callsWith('x_{199}')).toBe(1);
    html('$$x_{199}$$');
    expect(callsWith('x_{199}')).toBe(1);

    // Oldest entry: evicted, so it renders again (the cache never grows unbounded).
    expect(callsWith('x_{0}')).toBe(1);
    html('$$x_{0}$$');
    expect(callsWith('x_{0}')).toBe(2);
  });
});
