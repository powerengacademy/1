import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderInlineMd, TutorMarkdown } from '../components/inline-md';

function html(text: string): string {
  return renderToStaticMarkup(<>{renderInlineMd(text)}</>);
}

function markdown(text: string): string {
  return renderToStaticMarkup(<TutorMarkdown text={text} />);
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

  // The bug: inline $…$ math (mandatory per the prompt overhaul) had NO rule,
  // so every $Q$, $m$, $T_2 - T_1$ printed as literal $…$ source mid-stream.
  it('renders inline $...$ as a KaTeX span (not literal source) mid-stream', () => {
    const out = html('Where $Q$ is heat and $m$ is mass.');
    expect(out).toContain('class="katex"');
    expect(out).not.toContain('$Q$');
    expect(out).not.toContain('$m$');
  });

  it('renders inline math with LaTeX commands, e.g. $Q = 500\\ \\text{kJ}$', () => {
    // KaTeX renders the math AND echoes the source in a hidden <annotation> for
    // a11y, so the ONLY reliable signal is a real katex span (no literal `$…$`).
    const out = html('Given: $Q = 500\\ \\text{kJ}$ at the header.');
    expect(out).toContain('class="katex"');
    expect(out).not.toContain('$Q = 500');
  });

  it('is streaming-safe: an unclosed inline $ renders as text until its pair arrives', () => {
    expect(html('Solving $T_2 = ')).toContain('$T_2 = ');
    expect(html('Solving $T_2 = ')).not.toContain('class="katex"');
    expect(html('Solving $T_2 = T_1$ now')).toContain('class="katex"');
  });

  it('does not treat a "$5 and $9" price pair as inline math (pandoc rule: closing $ before a digit)', () => {
    const out = html('Between $5 and $9 per unit.');
    expect(out).not.toContain('class="katex"');
    expect(out).toContain('$5');
    expect(out).toContain('$9');
  });

  it('does not crash on a lone $ in prose', () => {
    expect(() => html('It costs $ per hour to run.')).not.toThrow();
    expect(html('It costs $ per hour to run.')).toContain('$ per hour');
  });
});

describe('TutorMarkdown (settled Chief bubbles — full pipeline)', () => {
  // The founder's exact pasted output that rendered as RAW text.
  const FOUNDER = [
    'Where $Q$ is heat (kJ), $m$ is mass (kg), $c$ is specific heat (kJ/kg·°C).',
    '',
    'Given: $Q = 500\\ \\text{kJ}$, $m = 10\\ \\text{kg}$.',
    '',
    '$$T_2 = T_1 + \\frac{Q}{mc}$$',
    '',
    '# Mental Model',
    '',
    '- first bullet',
    '- second bullet',
    '',
    '1. Step one',
    '2. Step two',
  ].join('\n');

  it("renders the founder's exact string with NO literal $, #, or leading - visible", () => {
    const out = markdown(FOUNDER);
    // Inline + display math both became KaTeX — no literal dollar delimiters.
    // (KaTeX still echoes the LaTeX source in a hidden a11y <annotation>, so
    // assert on the visible delimiters, not on command substrings.)
    expect(out).toContain('class="katex"');
    expect(out).not.toContain('$Q$');
    expect(out).not.toContain('$$T_2');
    // Header became an <h*>, not a literal '#'.
    expect(out).toMatch(/<h[1-6][^>]*>Mental Model<\/h[1-6]>/);
    expect(out).not.toContain('# Mental Model');
    // Bullets + numbered steps became list items, not literal '-' / '1.'.
    expect(out).toContain('<ul');
    expect(out).toContain('<ol');
    expect(out).toContain('<li');
    expect(out).toContain('first bullet');
    expect(out).toContain('Step one');
  });

  it('renders inline $...$ math in the settled path', () => {
    const out = markdown('The relation is $E = mc^2$ exactly.');
    expect(out).toContain('class="katex"');
    expect(out).not.toContain('$E = mc^2$');
  });

  it('renders **bold**, *italic*, and `code`', () => {
    const out = markdown('Watch the **level**, the *drum*, and `Q = mL`.');
    expect(out).toContain('<strong');
    expect(out).toContain('level');
    expect(out).toContain('<em>drum</em>');
    expect(out).toContain('<code');
  });
});
