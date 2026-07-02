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
});
