import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import {
  canonicalizeTechnicalText,
  formatTechnicalText,
  isMathContext,
  projectSegments,
  rehypeTechnicalText,
  splitEquationChain,
  splitSpans,
  type Segment,
} from '@/lib/technical-text';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { TechnicalBlockReveal } from '@/components/technical-text-reveal';

const NNBSP = ' ';
const MINUS = '−';

/** The plain-text-projection invariant: nothing added, nothing dropped, ever. */
function expectInvariant(text: string): Segment[] {
  const segs = formatTechnicalText(text);
  expect(canonicalizeTechnicalText(projectSegments(segs))).toBe(canonicalizeTechnicalText(text));
  return segs;
}

const asText = (segs: Segment[]): string => segs.map((s) => s.value).join('');
const kinds = (segs: Segment[]): string[] => segs.map((s) => s.kind);

// ---------------------------------------------------------------------------
// The three production samples (verbatim from the served bank)
// ---------------------------------------------------------------------------

const SAMPLE_POLYTROPIC =
  'P2 = P1×(V1/V2)^n = 110×(2.5/0.4)^1.3 = 110×6.25^1.3 = 110×10.833 = 1191.3 kPa. "687.5 kPa" uses plain Boyle\'s law (V1/V2 without the exponent n).';
const SAMPLE_NPSH =
  'NPSH margin = suction pressure - vapour pressure = 145 - 101.3 = 43.7 kPa; convert with the actual density: h = 43700/(958 x 9.81) = 4.65 m. 4.46 m uses the 0.102 m/kPa shortcut, only valid at 1000 kg/m^3, not 958 kg/m^3 here.';
const SAMPLE_STRESS =
  'Tensile stress = load/area. Area of the round bar: 0.7854 d^2 = 0.7854 x (0.05 m)^2 = 0.0019635 m^2. Stress = 100 kN / 0.0019635 m^2 = 50 929 kPa.';

describe('formatTechnicalText — production samples', () => {
  it('typesets the polytropic-compression explanation', () => {
    const segs = expectInvariant(SAMPLE_POLYTROPIC);
    // P2 / P1 / V1 / V2 subscripted
    expect(segs).toContainEqual({ kind: 'sub', value: '2' });
    expect(segs).toContainEqual({ kind: 'sub', value: '1' });
    // exponents ^n and ^1.3 as sup
    expect(segs).toContainEqual({ kind: 'sup', value: 'n' });
    expect(segs).toContainEqual({ kind: 'sup', value: '1.3' });
    // × stays a proper op; result quantity is non-breaking
    expect(segs).toContainEqual({ kind: 'op', value: '×' });
    expect(segs).toContainEqual({ kind: 'quantity', value: `1191.3${NNBSP}kPa` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `687.5${NNBSP}kPa` });
    // the caret characters themselves are consumed into sup segments
    expect(asText(segs)).not.toContain('^');
  });

  it('typesets the NPSH explanation (spaced minus, x→×, kg/m^3→kg/m³)', () => {
    const segs = expectInvariant(SAMPLE_NPSH);
    expect(segs).toContainEqual({ kind: 'op', value: `${NNBSP}${MINUS}${NNBSP}` });
    expect(segs).toContainEqual({ kind: 'op', value: `${NNBSP}×${NNBSP}` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `43.7${NNBSP}kPa` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `4.65${NNBSP}m` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `1000${NNBSP}kg/m³` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `958${NNBSP}kg/m³` });
    // the 0.102 m/kPa shortcut survives verbatim (just non-breaking)
    expect(segs).toContainEqual({ kind: 'quantity', value: `0.102${NNBSP}m/kPa` });
    // the word-operand ' - ' (suction pressure - vapour pressure) stays a hyphen
    expect(asText(segs)).toContain('suction pressure - vapour pressure');
  });

  it('typesets the tensile-stress explanation (m^2→m², grouped 50 929)', () => {
    const segs = expectInvariant(SAMPLE_STRESS);
    expect(segs).toContainEqual({ kind: 'sup', value: '2' }); // d^2 and (…)^2
    expect(segs).toContainEqual({ kind: 'quantity', value: `0.05${NNBSP}m` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `0.0019635${NNBSP}m²` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `100${NNBSP}kN` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `50${NNBSP}929${NNBSP}kPa` });
    // prose sentence head untouched
    expect(asText(segs)).toContain('Tensile stress = load/area.');
  });
});

// ---------------------------------------------------------------------------
// Prose false-positive suite — must pass through completely untouched
// ---------------------------------------------------------------------------

describe('formatTechnicalText — prose passes through untouched', () => {
  const untouched = [
    'SA-213 tube material is specified for superheater service.',
    'B31.1 covers power piping; B31.3 covers process piping.',
    'PG-60 lists the required gauge connections.',
    'Type 347 stainless resists sensitization better than Type 304.',
    'See Ch11 Objective 4 for the firing sequence.',
    'The code was revised in 2019 and again in 2023.',
    'Keep clearance in the 2-3 mm range for this seal.',
    'The plant runs 24/7 with two operators per shift.',
    'AWS specification A5.1 is renamed by ASME as SFA-5.1.',
    'Working exclusively with F4 filler metals requires re-testing.',
    'A refinery separates a C4 stream by distillation.',
    'It took 45 seconds for the level to recover.',
    'What is the primary purpose of a boiler low-water fuel cutoff?',
    'Grade A1 steel plate and Type 2 anchors are listed separately.',
  ];
  for (const text of untouched) {
    it(`leaves "${text.slice(0, 44)}…" verbatim`, () => {
      const segs = expectInvariant(text);
      expect(segs).toEqual([{ kind: 'text', value: text }]);
    });
  }

  it('never subscripts designations even inside a math sentence', () => {
    const segs = expectInvariant('Per B31.1 the stress = 100 kN / 0.002 m2 on SA-213 tube.');
    const text = asText(segs);
    expect(text).toContain('B31.1');
    expect(text).toContain('SA-213');
    expect(kinds(segs)).not.toContain('sub');
  });

  it('suppresses subscripts in reaction-equation spans (no half-typeset chemistry)', () => {
    const segs = expectInvariant('Hydrogen burns as 2H2 + O2 -> 2H2O and the ratio is 2:1.');
    expect(kinds(segs)).not.toContain('sub');
  });

  it('still subscripts chemistry outside arrow spans when operator-adjacent', () => {
    const segs = expectInvariant('Excess O2 = 3% keeps the flue gas efficient.');
    expect(segs).toContainEqual({ kind: 'sub', value: '2' });
    expect(segs).toContainEqual({ kind: 'quantity', value: '3%' });
  });
});

// ---------------------------------------------------------------------------
// Rule details
// ---------------------------------------------------------------------------

describe('formatTechnicalText — rule details', () => {
  it('handles ^(n-1) and ^{n-1} exponents', () => {
    expect(expectInvariant('T2/T1 = (P2/P1)^(n-1) at constant m.')).toContainEqual({
      kind: 'sup',
      value: `(n-1)`,
    });
    const braced = formatTechnicalText('T2/T1 = (P2/P1)^{n-1} at constant m.');
    expect(braced).toContainEqual({ kind: 'sup', value: 'n-1' });
    expect(canonicalizeTechnicalText(projectSegments(braced))).toBe(
      canonicalizeTechnicalText('T2/T1 = (P2/P1)^{n-1} at constant m.'),
    );
  });

  it('handles negative exponents and s^-1 units', () => {
    const segs = expectInvariant('The decay rate = 5 x 10^-6 s^-1 at rated load.');
    expect(segs).toContainEqual({ kind: 'sup', value: `${MINUS}6` });
    // standalone s^-1 typesets via the caret rule (s + superscript −1)
    expect(segs).toContainEqual({ kind: 'sup', value: `${MINUS}1` });
    // in UNIT position (after a number) it folds to the unicode form
    expect(expectInvariant('shear rate = 40 s^-1 at speed')).toContainEqual({
      kind: 'quantity',
      value: `40${NNBSP}s⁻¹`,
    });
  });

  it('converts bare metric exponents in unit position only (m2, m/s2)', () => {
    const segs = expectInvariant('a = F/m = 12/2 = 6 m/s2 across the 40 m2 plate.');
    expect(segs).toContainEqual({ kind: 'quantity', value: `6${NNBSP}m/s²` });
    expect(segs).toContainEqual({ kind: 'quantity', value: `40${NNBSP}m²` });
  });

  it('keeps subscripting COHERENT across a span (V4 everywhere once qualified)', () => {
    const segs = expectInvariant('Calculate V4 using V4 = V3(P3/P4)^(1/n), then check V4 again.');
    // every V4 occurrence subscripts — never a mixed render of the same token
    expect(segs.filter((s) => s.kind === 'text' && s.value.includes('V4'))).toEqual([]);
    expect(segs.filter((s) => s.kind === 'sub' && s.value === '4').length).toBeGreaterThanOrEqual(3);
  });

  it('digit 5-9 never subscripts (designation territory)', () => {
    const segs = expectInvariant('R5 = 100 ohm in series with R2 = 50 ohm.');
    expect(asText(segs)).toContain('R5');
    expect(segs).toContainEqual({ kind: 'sub', value: '2' });
  });

  it('multiplication only between numeric/parenthesized operands', () => {
    const segs = expectInvariant('P = 1.73 x EL x IL x 0.8, so P = 415 x 10 x 0.8 = 3320 W.');
    const text = asText(segs);
    // letter-operand x untouched, numeric x converted
    expect(text).toContain('EL x IL');
    expect(segs.filter((s) => s.kind === 'op').length).toBeGreaterThanOrEqual(2);
  });

  it('P1V1 = P2V2 compound tokens subscript pairwise', () => {
    const segs = expectInvariant('Boyle: P1V1 = P2V2 at constant T.');
    expect(segs.filter((s) => s.kind === 'sub').length).toBe(4);
    expect(asText(segs)).toContain('P');
    expect(asText(segs)).toContain('V');
  });

  it('grouped thousands become non-breaking inside math context', () => {
    const segs = expectInvariant('Mass = 0.284 / 20 000 = 14.2 x 10^-6 per degC.');
    expect(asText(segs)).toContain(`20${NNBSP}000`);
  });

  it('°C attaches with no space added', () => {
    const segs = expectInvariant('T2 = 180°C and T1 = 25°C.');
    expect(segs).toContainEqual({ kind: 'quantity', value: '180°C' });
  });

  it('forceMath typesets standalone symbols (code-lookup)', () => {
    const segs = formatTechnicalText('P1', { forceMath: true });
    expect(segs).toEqual([
      { kind: 'text', value: 'P' },
      { kind: 'sub', value: '1' },
    ]);
    // hard guards hold even when forced
    expect(formatTechnicalText('SA-213', { forceMath: true })).toEqual([
      { kind: 'text', value: 'SA-213' },
    ]);
  });

  it('empty and whitespace-only inputs are safe', () => {
    expect(formatTechnicalText('')).toEqual([{ kind: 'text', value: '' }]);
    expect(formatTechnicalText('   ')).toEqual([{ kind: 'text', value: '   ' }]);
  });
});

// ---------------------------------------------------------------------------
// splitSpans / isMathContext
// ---------------------------------------------------------------------------

describe('splitSpans', () => {
  it('reconstructs the input exactly', () => {
    for (const s of [SAMPLE_POLYTROPIC, SAMPLE_NPSH, SAMPLE_STRESS, 'One. Two! Three?\nFour']) {
      expect(splitSpans(s).join('')).toBe(s);
    }
  });
  it('never splits at decimal points', () => {
    expect(splitSpans('h = 101.3 kPa exactly')).toEqual(['h = 101.3 kPa exactly']);
  });
});

describe('isMathContext', () => {
  it('detects equations, carets and digit-operator-digit', () => {
    expect(isMathContext('P = 5 kPa')).toBe(true);
    expect(isMathContext('the ratio 2.5/0.4 applies')).toBe(true);
    expect(isMathContext('area is 0.7854 d^2 here')).toBe(true);
    expect(isMathContext('compare V1/V2 with the chart')).toBe(true);
  });
  it('rejects plain prose, ranges and designations', () => {
    expect(isMathContext('The low-water cutoff protects the boiler.')).toBe(false);
    expect(isMathContext('a 2-3 mm clearance')).toBe(false);
    expect(isMathContext('per B31.1 and SA-213')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// splitEquationChain
// ---------------------------------------------------------------------------

describe('splitEquationChain', () => {
  it('extracts the polytropic chain with surrounding prose intact', () => {
    const parts = splitEquationChain(SAMPLE_POLYTROPIC);
    expect(parts[0]).toEqual({
      kind: 'chain',
      lead: 'P2',
      steps: ['P1×(V1/V2)^n', '110×(2.5/0.4)^1.3', '110×6.25^1.3', '110×10.833', '1191.3 kPa.'],
    });
    expect(parts[1]!.kind).toBe('text');
    expect((parts[1] as { value: string }).value).toContain('Boyle');
  });

  it('extracts BOTH chains from the NPSH explanation (clause-scoped on ;)', () => {
    const parts = splitEquationChain(SAMPLE_NPSH);
    const chains = parts.filter((p) => p.kind === 'chain');
    expect(chains).toHaveLength(2);
    expect(chains[0]).toMatchObject({ lead: 'NPSH margin' });
    expect((chains[0] as { steps: string[] }).steps).toEqual([
      'suction pressure - vapour pressure',
      '145 - 101.3',
      '43.7 kPa',
    ]);
    expect(chains[1]).toMatchObject({ lead: 'h', steps: ['43700/(958 x 9.81)', '4.65 m.'] });
    // the connective prose stays text
    expect(parts.some((p) => p.kind === 'text' && p.value.includes('convert with the actual density:'))).toBe(true);
    // the trailing shortcut sentence stays prose
    expect(parts.some((p) => p.kind === 'text' && p.value.includes('0.102 m/kPa shortcut'))).toBe(true);
  });

  it('extracts the stress chains but leaves the one-equals definition inline', () => {
    const parts = splitEquationChain(SAMPLE_STRESS);
    const chains = parts.filter((p) => p.kind === 'chain');
    expect(chains).toHaveLength(2);
    // "Tensile stress = load/area." has ONE =, stays prose
    expect(parts[0]).toMatchObject({ kind: 'text' });
    expect((parts[0] as { value: string }).value).toContain('Tensile stress = load/area.');
    expect(chains[0]).toMatchObject({ lead: '0.7854 d^2' });
    expect(chains[1]).toMatchObject({ lead: 'Stress' });
  });

  it('never chains sentences that merely contain two scattered = signs', () => {
    const text = 'Note a = b means x = y in this notation.';
    expect(splitEquationChain(text)).toEqual([{ kind: 'text', value: text }]);
  });

  it('never chains across unbalanced parentheses', () => {
    const text = 'P2 = 1191 kPa (from n = 1.3) as computed.';
    expect(splitEquationChain(text)).toEqual([{ kind: 'text', value: text }]);
  });

  it('passes prose through whole', () => {
    const text = 'No math here at all.';
    expect(splitEquationChain(text)).toEqual([{ kind: 'text', value: text }]);
  });
});

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

describe('<TechnicalText />', () => {
  it('renders plain prose as a bare string (test-stable, no extra nodes)', () => {
    const { container } = render(<p><TechnicalText text="What is a boiler?" /></p>);
    expect(container.querySelector('p')!.innerHTML).toBe('What is a boiler?');
  });

  it('renders sup/sub/quantity elements for math', () => {
    const { container } = render(
      <p><TechnicalText text="P2 = P1×(V1/V2)^n = 1191.3 kPa" /></p>,
    );
    expect(container.querySelectorAll('sub').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('sup')!.textContent).toBe('n');
    const qty = container.querySelector('span.whitespace-nowrap');
    expect(qty).not.toBeNull();
    expect(qty!.textContent).toBe(`1191.3${NNBSP}kPa`);
  });

  it('emits only phrasing content (span/sub/sup — valid inside <p>)', () => {
    const { container } = render(<p><TechnicalText text={SAMPLE_NPSH} /></p>);
    expect(container.querySelector('div')).toBeNull();
  });
});

describe('<TechnicalBlock />', () => {
  it('renders a worked chain as an aligned step block', () => {
    render(<div data-testid="x"><TechnicalBlock text={SAMPLE_POLYTROPIC} /></div>);
    const host = screen.getByTestId('x');
    // the chain block exists and each continuation line leads with =
    const block = host.querySelector('span.block');
    expect(block).not.toBeNull();
    expect(block!.textContent).toContain('= 110');
    // surrounding prose still present
    expect(host.textContent).toContain('Boyle');
  });

  it('renders chain-free explanations exactly like TechnicalText', () => {
    const { container } = render(<p><TechnicalBlock text="Simple prose answer." /></p>);
    expect(container.querySelector('p')!.innerHTML).toBe('Simple prose answer.');
  });

  it('emits only phrasing content (safe inside <p>/<span>)', () => {
    const { container } = render(<p><TechnicalBlock text={SAMPLE_STRESS} /></p>);
    expect(container.querySelector('div')).toBeNull();
    expect(container.querySelectorAll('span.block').length).toBe(2);
  });
});

describe('<TechnicalBlockReveal />', () => {
  it('starts with only the setup line, then reveals ONE step per tap until the control disappears', async () => {
    const user = userEvent.setup();
    render(<div data-testid="r"><TechnicalBlockReveal text={SAMPLE_POLYTROPIC} /></div>);
    const host = screen.getByTestId('r');

    // Setup line (lead = step₁) visible; every later step hidden.
    expect(host.textContent).toContain('= P');
    expect(host.textContent).not.toContain('2.5/0.4');
    expect(host.textContent).not.toContain('6.25');
    expect(host.textContent).not.toContain('10.833');
    expect(host.textContent).not.toContain('1191.3');
    // Surrounding prose is fully visible from the start.
    expect(host.textContent).toContain('Boyle');
    // The one-time cue rides the first hidden step only.
    expect(screen.getByText('Work it forward — what comes next?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next step/i }));
    expect(host.textContent).toContain('2.5/0.4'); // step 2 revealed
    expect(host.textContent).not.toContain('10.833'); // later steps still hidden
    expect(screen.queryByText(/work it forward/i)).not.toBeInTheDocument(); // one-time

    await user.click(screen.getByRole('button', { name: /next step/i })); // 110×6.25^1.3
    await user.click(screen.getByRole('button', { name: /next step/i })); // 110×10.833
    expect(host.textContent).toContain('10.833');
    expect(host.textContent).not.toContain('1191.3');

    await user.click(screen.getByRole('button', { name: /next step/i })); // final step
    expect(host.textContent).toContain('1191.3');
    // After the last line, both controls disappear.
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show all steps/i })).not.toBeInTheDocument();
  });

  it('"Show all steps" opens every remaining line across ALL chains at once', async () => {
    const user = userEvent.setup();
    render(<div data-testid="all"><TechnicalBlockReveal text={SAMPLE_NPSH} /></div>);
    const host = screen.getByTestId('all');

    // Two chains -> two independent Next-step controls; the prose between and
    // after them is fully visible from the start.
    expect(screen.getAllByRole('button', { name: /next step/i })).toHaveLength(2);
    expect(host.textContent).toContain('convert with the actual density:');
    expect(host.textContent).toContain('0.102');
    expect(host.textContent).not.toContain('101.3'); // chain 1, step 2
    expect(host.textContent).not.toContain('4.65'); // chain 2, step 2

    await user.click(screen.getAllByRole('button', { name: /show all steps/i })[0]!);
    expect(host.textContent).toContain('101.3');
    expect(host.textContent).toContain('43.7');
    expect(host.textContent).toContain('4.65');
    expect(screen.queryByRole('button', { name: /next step/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show all steps/i })).not.toBeInTheDocument();
  });

  it('is keyboard operable: a real button, tab reaches it, Enter reveals a step', async () => {
    const user = userEvent.setup();
    render(<div data-testid="k"><TechnicalBlockReveal text={SAMPLE_POLYTROPIC} /></div>);
    const host = screen.getByTestId('k');
    const next = screen.getByRole('button', { name: /next step/i });
    expect(next).toHaveAttribute('type', 'button');
    await user.tab();
    expect(next).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(host.textContent).toContain('2.5/0.4');
  });

  it('renders chain-free explanations byte-identically to <TechnicalBlock>', () => {
    // Plain prose — the bare-string fast path.
    const prose = render(<p><TechnicalBlockReveal text="Simple prose answer." /></p>);
    expect(prose.container.querySelector('p')!.innerHTML).toBe('Simple prose answer.');
    // Math with a single '=' — still no chain, still exactly today's output.
    const text = 'Stress = 100 kN / 0.002 m^2 on the bar.';
    const plain = render(<p><TechnicalBlock text={text} /></p>);
    const reveal = render(<p><TechnicalBlockReveal text={text} /></p>);
    expect(reveal.container.querySelector('p')!.innerHTML).toBe(
      plain.container.querySelector('p')!.innerHTML,
    );
  });

  it('emits only phrasing content (safe inside <p>/<span>)', () => {
    const { container } = render(<p><TechnicalBlockReveal text={SAMPLE_POLYTROPIC} /></p>);
    expect(container.querySelector('div')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Rehype plugin
// ---------------------------------------------------------------------------

interface TNode { type: 'text'; value: string }
interface ENode { type: 'element'; tagName: string; properties?: Record<string, unknown>; children: (TNode | ENode)[] }

const text = (value: string): TNode => ({ type: 'text', value });
const el = (tagName: string, children: (TNode | ENode)[], properties: Record<string, unknown> = {}): ENode =>
  ({ type: 'element', tagName, properties, children });

describe('rehypeTechnicalText', () => {
  const run = (tree: unknown) => { rehypeTechnicalText()(tree); return tree; };

  it('typesets text nodes in paragraph content', () => {
    const tree = { type: 'root', children: [el('p', [text('Stress = 100 kN / 0.002 m^2 here.')])] };
    run(tree);
    const p = (tree.children[0] as ENode).children;
    expect(p.length).toBeGreaterThan(1);
    expect(p.some((n) => n.type === 'element' && n.tagName === 'span')).toBe(true);
  });

  it('leaves prose text nodes alone (no node churn)', () => {
    const tree = { type: 'root', children: [el('p', [text('Plain prose sentence.')])] };
    run(tree);
    expect((tree.children[0] as ENode).children).toEqual([text('Plain prose sentence.')]);
  });

  it('skips code, pre, links and KaTeX output', () => {
    const codeText = text('x = 5 kPa x 2');
    const kaTeX = el('span', [text('P_1 = 5 kPa x 2')], { className: ['katex'] });
    const link = el('a', [text('5 kPa x 2 = 10')], { href: '#' });
    const pre = el('pre', [el('code', [text('m^2 = 4')])]);
    const tree = { type: 'root', children: [el('code', [codeText]), kaTeX, link, pre] };
    run(tree);
    expect((tree.children[0] as ENode).children).toEqual([codeText]);
    expect(kaTeX.children).toEqual([text('P_1 = 5 kPa x 2')]);
    expect(link.children).toEqual([text('5 kPa x 2 = 10')]);
    expect(((pre.children[0] as ENode).children)).toEqual([text('m^2 = 4')]);
  });

  it('recurses into nested non-skipped elements', () => {
    const tree = {
      type: 'root',
      children: [el('ul', [el('li', [el('strong', [text('P2 = P1×(V1/V2)^n')])])])],
    };
    run(tree);
    const strong = ((tree.children[0] as ENode).children[0] as ENode).children[0] as ENode;
    expect(strong.children.some((n) => n.type === 'element' && n.tagName === 'sub')).toBe(true);
    expect(strong.children.some((n) => n.type === 'element' && n.tagName === 'sup')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Property battery — invariant holds on assorted real-shaped strings
// ---------------------------------------------------------------------------

describe('plain-text-projection invariant (property battery)', () => {
  const battery = [
    SAMPLE_POLYTROPIC,
    SAMPLE_NPSH,
    SAMPLE_STRESS,
    'EP/ES = NP/NS, so ES = EP x NS/NP = 40 x (600/150) = 40 x 4 = 160 V.',
    'Multiplying same-base powers adds indices: P^3 × P^2 = P^5.',
    'alpha = changeL / (L x changeT) = 0.284 / 20 000 = 14.2 x 10^-6 per degC.',
    'Q = m c dT = 3.8 x 4.183 x (100 - 18) = 1303.5 kJ; LE = 2257 kJ/kg applies.',
    'At 900 kPa, hf = 742.83 kJ/kg and hfg = 2031.1 kJ/kg.',
    'class 300 = 11.6 bar at 500 degC; class 600 = 23.2 bar at 500 degC.',
    'A B16.5 Group 1.2 table; CSA E55XX = 550 MPa; R4 = 750 ohm balances R1, R2, R3.',
    'Efficiency = 0.44 x 2500 = 1100 kW at 60% MCR (0.102 m/kPa does not apply).',
    'V = 4/3 pi r^3 = 4/3 x 3.1416 x 2^3 = 33.5 m3.',
    'The 2:1 ratio, the 24/7 shift, the 2-3 mm gap, and B31.1 all stay put.',
  ];
  for (const s of battery) {
    it(`round-trips "${s.slice(0, 40)}…"`, () => {
      expectInvariant(s);
    });
  }
});
