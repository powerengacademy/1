import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderInlineMd } from '../components/inline-md';

function html(text: string): string {
  return renderToStaticMarkup(<>{renderInlineMd(text)}</>);
}

describe('renderInlineMd (the Chief chat bubbles)', () => {
  it('renders **bold** as <strong>', () => {
    expect(html('Watch the **feedwater level** closely.')).toContain(
      '<strong class="font-semibold">feedwater level</strong>',
    );
  });

  it('renders *italic* and `code`', () => {
    const out = html('That is *latent heat* — try `Q = m·L`.');
    expect(out).toContain('<em>latent heat</em>');
    expect(out).toContain('Q = m·L</code>');
  });

  it('passes plain text through untouched', () => {
    expect(html('No markers here.')).toBe('No markers here.');
  });

  it('is streaming-safe: an unclosed ** renders as raw text until the pair closes', () => {
    expect(html('The **superheater')).toContain('The **superheater');
    expect(html('The **superheater** is')).toContain('<strong class="font-semibold">superheater</strong>');
  });

  it('does not treat "* " list bullets as italics', () => {
    expect(html('* first point\n* second point')).not.toContain('<em>');
  });

  // Regression: the Chief's chat bubble had ZERO math rendering — a formula the
  // model wrote as $$...$$ (mirroring the lesson-body convention it's shown as
  // grounding context) printed as literal, garbled LaTeX source.
  it('renders $$...$$ as real KaTeX output, not literal source', () => {
    const out = html("Newton's second law: $$F = ma$$ is the key relation.");
    expect(out).toContain('class="katex"');
    expect(out).not.toContain('$$');
  });

  it('leaves a lone dollar sign (a price) as literal text, never treated as math', () => {
    const out = html('The Paper Pass is $399 and the Class Pass is $699 — both one-time.');
    expect(out).not.toContain('class="katex"');
    expect(out).toContain('$399');
    expect(out).toContain('$699');
  });

  it('an unclosed $$ mid-stream renders as plain text instead of breaking', () => {
    const out = html('Solving for velocity: $$v^2 = u^2 + 2a');
    expect(out).not.toContain('class="katex"');
    expect(out).toContain('$$v^2 = u^2 + 2a');
  });

  it('handles math alongside bold in the same message', () => {
    const out = html('The **combined gas law** is $$\\frac{P_1V_1}{T_1} = \\frac{P_2V_2}{T_2}$$ — memorize the form.');
    expect(out).toContain('<strong class="font-semibold">combined gas law</strong>');
    expect(out).toContain('class="katex"');
  });
});
