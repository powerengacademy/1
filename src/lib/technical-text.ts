/**
 * @module lib/technical-text
 * The math-presentation tokenizer for the plain-text question bank (stems /
 * options / hints / explanations) and lesson prose.
 *
 * The bank is deliberately plain text (only 6 of ~5.6k served questions carry
 * `$` LaTeX), so every runner used to render `110×(2.5/0.4)^1.3 = ... kg/m^3`
 * as raw ASCII. This module upgrades that text TYPOGRAPHICALLY — real
 * superscripts, subscripted variables, proper ×/−, non-breaking quantities —
 * WITHOUT re-authoring content and WITHOUT KaTeX (which was deliberately
 * code-split out of the practice route; ~85kB of JS for what is, in this
 * corpus, pure arithmetic typography).
 *
 * DESIGN CONTRACT (tested property-style across the whole served corpus):
 * `formatTechnicalText` is a PURE, deterministic function whose plain-text
 * projection equals its input except for these documented substitutions:
 *   - ` x ` / `*` between numeric operands → `×`
 *   - `^2`, `^1.3`, `^n`, `^(n-1)`, `^{...}` → superscript (braces unbraced)
 *   - unit-position exponents → unicode: m^2→m², m^3→m³, m2→m², s^-1→s⁻¹
 *   - breakable spaces inside quantities / grouped thousands / around ops →
 *     narrow no-break space (U+202F)
 *   - arithmetic `-` in math context → true minus (U+2212)
 * Nothing else is ever added or dropped. `canonicalizeTechnicalText` folds
 * exactly those substitutions so `canon(project(format(s))) === canon(s)`.
 *
 * All transforms apply ONLY inside a detected MATH CONTEXT (a sentence-level
 * span containing `=`, a digit-operator-digit pattern, a caret exponent, or a
 * var1/var2 pattern). Prose passes through untouched — "SA-213", "B31.1",
 * "Ch11 Objective 4", "Type 347", years, ranges like "2-3 mm" all survive
 * verbatim (guarded + corpus-verified).
 *
 * Pure TS, zero imports — also consumed by node scripts (corpus audits) and
 * the rehype plugin for lesson bodies (mounted AFTER rehype-katex; skips
 * code/pre/links/KaTeX output).
 */

export type SegmentKind = 'text' | 'sup' | 'sub' | 'quantity' | 'op';

export interface Segment {
  kind: SegmentKind;
  value: string;
}

export interface FormatOptions {
  /**
   * Treat the WHOLE string as math (skip context detection and the
   * operator-adjacency requirement for subscripts). For strings that are known
   * equations/symbols — the code-lookup drawer's formula & variable strings,
   * equation-chain steps — never for stems/options/explanations.
   */
  forceMath?: boolean;
}

// ---------------------------------------------------------------------------
// Glyphs
// ---------------------------------------------------------------------------

/** Narrow no-break space — the thin space inside quantities and around ops. */
const NNBSP = ' ';
/** True minus sign. */
const MINUS = '−';
/** Multiplication sign. */
const TIMES = '×';

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '-': '⁻',
};
const SUPERSCRIPT_CHARS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

// ---------------------------------------------------------------------------
// Unit lexicon — built from a scan of the served corpus (see the corpus
// dry-run in the module docblock). Longest-first so `kPa` wins over `Pa`.
// Deliberately EXCLUDED ambiguous English words: "in", "t", "a", "C", "F".
// ---------------------------------------------------------------------------

const UNIT_BASES = [
  // pressure
  'kPag', 'kPaa', 'kPa', 'MPa', 'GPa', 'Pa', 'bar', 'mbar', 'psia', 'psig', 'psi', 'atm',
  // energy / power / torque
  'kJ', 'MJ', 'GJ', 'kWh', 'MWh', 'kW', 'MW', 'GW', 'J', 'W', 'Btu', 'hp', 'Nm',
  // temperature (the corpus writes both °C and degC — keep each verbatim)
  '°C', '°F', 'degC', 'degF', 'K',
  // length / area / volume
  'mm', 'cm', 'dm', 'km', 'm', 'L', 'mL', 'ha',
  // mass / force
  'kg', 'mg', 'g', 'tonnes', 'tonne', 'kN', 'MN', 'N',
  // time / rates
  'ms', 'min', 'hr', 'h', 's', 'rpm', 'RPM', 'ppm', 'ppb',
  // electrical
  'kV', 'mV', 'V', 'mA', 'kA', 'A', 'Ω', 'ohms', 'ohm', 'kHz', 'Hz', 'kvar', 'kVA', 'VA',
  // chemistry / misc — kgK covers the corpus's dot-less "kJ/kgK"
  'mol', 'kmol', 'pH', 'µS', 'uS', 'mS', 'kgK',
] as const;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Longest-first so `kPa` wins over `Pa` and `mol` over `m`. */
const UNIT_ALTS = [...UNIT_BASES].sort((a, b) => b.length - a.length).map(escapeRe).join('|');

/** One unit atom: base + optional exponent (`^-1`, `^2`, bare 2/3 on metric
 *  lengths and `/s` — m2, m3, mm2, m/s2 — or an authored unicode superscript). */
const UNIT_ATOM_SRC =
  `(?:${UNIT_ALTS})` +
  `(?:\\^-?\\d|[${SUPERSCRIPT_CHARS}⁻]+|(?<=m|mm|cm|dm|km|\\/s)[23](?![0-9]))?`;

/** Compound unit: atoms joined by `/` or `·` (kJ/kg·K, kg/m^3, m/s, m³/h). */
const UNIT_SRC = `${UNIT_ATOM_SRC}(?:[/·]${UNIT_ATOM_SRC})*`;

/** A number: `1234`, `0.05`, `1,188`, or space-grouped thousands `50 929`. */
const NUM_SRC = '\\d{1,3}(?: \\d{3})+(?:\\.\\d+)?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?';

/** number [+ space + unit | %/°C attached] — sticky, tried at digit positions. */
const QTY_RE = new RegExp(
  `(?<num>${NUM_SRC})(?:(?<sp> ?)(?<unit>${UNIT_SRC})|(?<pct>%|°[CF]?))?`,
  'y',
);

/** Exponent after `^`: `{...}`, `(...)`, signed number, or one letter. */
const EXP_RE = /\{([^{}]{1,24})\}|\(([^()]{1,24})\)|(-?\d+(?:\.\d+)*)|(-?[A-Za-z])(?![A-Za-z0-9])/y;

/** Run of single-letter variables with digit-1-4 subscripts: P1, V2, P1V1,
 *  R4, h4. Digits 5-9 are excluded on corpus evidence — letter+5-9 tokens are
 *  overwhelmingly designations (AWS A5.1, ASME P5.1, ladder-logic C7/C8). */
const SUBVAR_RE = /(?:[A-Za-z][1-4])+(?![0-9A-Za-z-]|\.\d)/y;
/** Global twin of SUBVAR_RE for the span pre-pass (token coherence). */
const SUBVAR_SCAN_RE = /(?:[A-Za-z][1-4])+(?![0-9A-Za-z-]|\.\d)/g;
/** Reaction-equation spans (2H2 + O2 -> 2H2O): multi-letter element symbols
 *  (Fe, Co…) can never subscript, so partial subscripting would render ONE
 *  equation two ways — suppress subscripts in any span with a reaction arrow. */
const REACTION_ARROW_RE = /->|→|⇌|<=>/;

// ---------------------------------------------------------------------------
// Math-context detection (sentence-level spans)
// ---------------------------------------------------------------------------

const CONTEXT_RES: RegExp[] = [
  /=/,
  /\d\s?[×*+]\s?[\d(]/, // digit (×|*|+) digit/paren
  /\d x [\d(]/, // spaced ascii multiplication
  /\d\s?\/\s?\d/, // division between digits
  /[A-Za-z0-9)\]]\^[({]?[-+]?[0-9A-Za-z]/, // caret exponent
  /[A-Za-z][1-4]\s?[/×*+−-]\s?[A-Za-z][1-4](?![0-9A-Za-z-])/, // V1/V2 shapes
];

/** Does this span contain actual math (vs. plain prose)? Exported for reuse
 *  by the corpus audit; conservative by design. */
export function isMathContext(span: string): boolean {
  return CONTEXT_RES.some((re) => re.test(span));
}

/**
 * Split into sentence-level spans whose concatenation is EXACTLY the input
 * (separators stay attached to the preceding span). Boundaries: sentence
 * punctuation followed by whitespace, and newlines. Decimal points never
 * split (no whitespace follows them).
 */
export function splitSpans(text: string): string[] {
  const spans: string[] = [];
  const re = /[.!?]['")\]]*\s+|\n+/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    spans.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) spans.push(text.slice(start));
  return spans;
}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

function pushSeg(out: Segment[], kind: SegmentKind, value: string): void {
  if (value === '') return;
  const last = out[out.length - 1];
  if (last && last.kind === 'text' && kind === 'text') {
    last.value += value;
    return;
  }
  out.push({ kind, value });
}

/** Convert `^2` / bare `2|3` / `^-1` in UNIT POSITION to unicode superscripts. */
function cleanUnit(unit: string): string {
  return unit
    .replace(/\^(-?\d+)/g, (_, exp: string) =>
      exp.split('').map((c) => SUPERSCRIPT[c] ?? c).join(''),
    )
    .replace(/(?<=m|mm|cm|dm|km|\/s)([23])(?![0-9²³])/g, (_, d: string) => SUPERSCRIPT[d]!);
}

/** Chars that can carry an exponent (the base immediately before `^`). */
const SUP_BASE_RE = /[A-Za-z0-9)\]²³]/;
/** Operator adjacency for subscript variables (never plain ascii `x`):
 *  the char BEFORE the token / AFTER it must be a real math operator. */
const SUB_ADJ_BEFORE_RE = /[=×*/+(^−-]/;
const SUB_ADJ_AFTER_RE = /[=×*/+()^−-]/;
/** Operand chars that may sit LEFT of a multiplication / minus operator. */
const OPERAND_LEFT_RE = /[0-9)%²³]/;

function prevNonSpace(s: string, i: number): string {
  for (let k = i - 1; k >= 0; k--) if (s[k] !== ' ') return s[k]!;
  return '';
}
function nextNonSpace(s: string, i: number): string {
  for (let k = i; k < s.length; k++) if (s[k] !== ' ') return s[k]!;
  return '';
}

/**
 * Span pre-pass for SUBSCRIPT COHERENCE: the exact var tokens that are
 * operator-adjacent SOMEWHERE in the span. Every occurrence of a qualified
 * token subscripts, so "calculate V4 using V4 = V3(P3/P4)^(1/n)" renders V₄
 * consistently — while designations (AWS A5.1) never qualify anywhere.
 */
function qualifiedSubTokens(span: string): Set<string> {
  const qualified = new Set<string>();
  for (const m of span.matchAll(SUBVAR_SCAN_RE)) {
    const start = m.index!;
    if (/[A-Za-z0-9.]/.test(span[start - 1] ?? '')) continue; // inside a token
    if (qualified.has(m[0])) continue;
    if (
      SUB_ADJ_BEFORE_RE.test(prevNonSpace(span, start)) ||
      SUB_ADJ_AFTER_RE.test(nextNonSpace(span, start + m[0].length))
    ) {
      qualified.add(m[0]);
    }
  }
  return qualified;
}

function tokenizeMathSpan(span: string, out: Segment[], force: boolean): void {
  let i = 0;
  let textStart = 0;
  const emitTextTo = (end: number): void => {
    if (end > textStart) pushSeg(out, 'text', span.slice(textStart, end));
  };
  const lastKind = (): SegmentKind | null => (out.length ? out[out.length - 1]!.kind : null);
  const noSub = !force && REACTION_ARROW_RE.test(span);
  const subTokens = noSub ? null : qualifiedSubTokens(span);

  while (i < span.length) {
    const ch = span[i]!;
    const prev = i > 0 ? span[i - 1]! : '';

    // --- Caret exponent: base^2 · base^1.3 · base^n · base^(n-1) · base^{...}
    if (ch === '^' && SUP_BASE_RE.test(prev)) {
      EXP_RE.lastIndex = i + 1;
      const m = EXP_RE.exec(span);
      if (m) {
        const exp = (m[1] ?? (m[2] !== undefined ? `(${m[2]})` : undefined) ?? m[3] ?? m[4])!;
        emitTextTo(i);
        pushSeg(out, 'sup', exp.replace(/^-/, MINUS));
        i = EXP_RE.lastIndex;
        textStart = i;
        continue;
      }
    }

    // --- Numbers: quantities (number + unit / %), grouped thousands.
    // Guard: never start inside a larger token (B31.1, SA-213, v2.1, 90%RH).
    if (/\d/.test(ch) && !/[A-Za-z0-9.,°%-]/.test(prev)) {
      QTY_RE.lastIndex = i;
      const m = QTY_RE.exec(span);
      if (m) {
        const g = m.groups!;
        const num = g.num!;
        const unit = g.unit;
        const pct = g.pct;
        const end = QTY_RE.lastIndex;
        const after = span[end] ?? '';
        // The char after the whole match must close the token — never a
        // letter/digit ("5 min-long", "45 sec") or exponent marker.
        const closed = !/[A-Za-z0-9^_-]/.test(after);
        const numFixed = num.replace(/ /g, NNBSP); // grouped thousands
        if (unit !== undefined && closed) {
          emitTextTo(i);
          pushSeg(out, 'quantity', numFixed + (g.sp === ' ' ? NNBSP : '') + cleanUnit(unit));
          i = end;
          textStart = i;
          continue;
        }
        if (pct !== undefined && closed) {
          emitTextTo(i);
          pushSeg(out, 'quantity', numFixed + pct);
          i = end;
          textStart = i;
          continue;
        }
        // Grouped thousands with no unit still need their internal no-break.
        if (num.includes(' ')) {
          const numEnd = i + num.length;
          if (!/[A-Za-z0-9^_-]/.test(span[numEnd] ?? '')) {
            emitTextTo(i);
            pushSeg(out, 'quantity', numFixed);
            i = numEnd;
            textStart = i;
            continue;
          }
        }
        // Plain number — leave in the text run, but skip past it whole so its
        // interior (e.g. the "929" of "50 929x") is never re-matched.
        i += num.length;
        continue;
      }
    }

    // --- Multiplication: ` x ` / ` × ` / ` * ` between numeric operands,
    //     and unspaced `×` / `*`.
    if (ch === ' ' && /[x×*]/.test(span[i + 1] ?? '') && span[i + 2] === ' ') {
      const left = prevNonSpace(span, i);
      const right = nextNonSpace(span, i + 3);
      if ((OPERAND_LEFT_RE.test(left) || lastKind() === 'quantity') && /[0-9(.]/.test(right)) {
        emitTextTo(i);
        pushSeg(out, 'op', NNBSP + TIMES + NNBSP);
        i += 3;
        textStart = i;
        continue;
      }
    }
    if ((ch === '×' || ch === '*') && prev !== ' ' && span[i + 1] !== ' ') {
      const left = prevNonSpace(span, i);
      const right = nextNonSpace(span, i + 1);
      if ((OPERAND_LEFT_RE.test(left) || lastKind() === 'quantity') && /[0-9(.]/.test(right)) {
        emitTextTo(i);
        pushSeg(out, 'op', TIMES);
        i += 1;
        textStart = i;
        continue;
      }
    }

    // --- Binary minus: ` - ` between numeric operands (never bare ranges).
    if (ch === ' ' && span[i + 1] === '-' && span[i + 2] === ' ') {
      const left = prevNonSpace(span, i);
      const right = nextNonSpace(span, i + 3);
      if ((OPERAND_LEFT_RE.test(left) || lastKind() === 'quantity') && /[0-9(]/.test(right)) {
        emitTextTo(i);
        pushSeg(out, 'op', NNBSP + MINUS + NNBSP);
        i += 3;
        textStart = i;
        continue;
      }
    }

    // --- Subscript variables: P1, V2, T1, h2, R4, P1V1 — single letter +
    //     digit 1-4, operator-adjacent (unless forced). Hard-guarded against
    //     designations: boundary checks reject SA-213, B31.1, Ch11, Type 347,
    //     A5.1, "3a1-t4" (trailing letter/digit/hyphen/decimal breaks the
    //     SUBVAR_RE lookahead). Span-coherent via qualifiedSubTokens.
    if (!noSub && /[A-Za-z]/.test(ch) && !/[A-Za-z0-9.]/.test(prev)) {
      SUBVAR_RE.lastIndex = i;
      const m = SUBVAR_RE.exec(span);
      if (m) {
        const end = SUBVAR_RE.lastIndex;
        const adjacent =
          force ||
          subTokens!.has(m[0]) ||
          SUB_ADJ_BEFORE_RE.test(prevNonSpace(span, i)) ||
          SUB_ADJ_AFTER_RE.test(nextNonSpace(span, end));
        if (adjacent) {
          for (let k = 0; k < m[0].length; k += 2) {
            emitTextTo(i + k + 1);
            pushSeg(out, 'sub', m[0][k + 1]!);
            textStart = i + k + 2;
          }
          i = end;
          continue;
        }
        // Not operator-adjacent — skip the whole token as plain text.
        i = end;
        continue;
      }
    }

    i += 1;
  }
  emitTextTo(span.length);
}

/**
 * Tokenize technical text into render segments. Deterministic and pure; prose
 * spans come back as verbatim `text` segments. See the module contract.
 */
export function formatTechnicalText(text: string, opts?: FormatOptions): Segment[] {
  const out: Segment[] = [];
  if (opts?.forceMath) {
    tokenizeMathSpan(text, out, true);
  } else {
    for (const span of splitSpans(text)) {
      if (isMathContext(span)) tokenizeMathSpan(span, out, false);
      else pushSeg(out, 'text', span);
    }
  }
  return out.length ? out : [{ kind: 'text', value: '' }];
}

// ---------------------------------------------------------------------------
// Invariant helpers (used by the unit tests + the corpus audit)
// ---------------------------------------------------------------------------

/** Plain-text projection of segments: sup restores its `^`; all else verbatim. */
export function projectSegments(segments: Segment[]): string {
  return segments.map((s) => (s.kind === 'sup' ? `^${s.value}` : s.value)).join('');
}

/**
 * Fold EXACTLY the documented glyph substitutions so that for every input
 * `canon(projectSegments(formatTechnicalText(s))) === canon(s)`. Anything else
 * differing (content added or dropped) fails the invariant.
 */
export function canonicalizeTechnicalText(s: string): string {
  return s
    .replace(/\^\{([^{}]*)\}/g, '^$1') // ^{...} is unbraced by the sup rule
    .replace(/\^/g, '')
    .replace(/[   ]/g, ' ')
    .replace(/−/g, '-')
    .replace(/⁻/g, '-')
    .replace(/[×*]/g, 'x')
    .replace(/[⁰¹²³⁴-⁹]/g, (d) => String(SUPERSCRIPT_CHARS.indexOf(d)));
}

// ---------------------------------------------------------------------------
// Worked-step equation chains (explanation rendering)
// ---------------------------------------------------------------------------

export type ChainPart =
  | { kind: 'text'; value: string }
  | { kind: 'chain'; lead: string; steps: string[] };

/** Operator-ish content that qualifies a chain step that carries no digits
 *  (e.g. "suction pressure - vapour pressure"). */
const STEP_OP_RE = /[0-9×*/^+]| - /;

function balancedParens(s: string): boolean {
  let depth = 0;
  for (const c of s) {
    if (c === '(') depth += 1;
    else if (c === ')') { depth -= 1; if (depth < 0) return false; }
  }
  return depth === 0;
}

/** Split a clause into a chain, or null when it isn't a clean worked chain. */
function tryChain(clause: string): { before: string; lead: string; steps: string[] } | null {
  const eqCount = (clause.match(/=/g) ?? []).length;
  if (eqCount < 2) return null;
  const firstEq = clause.indexOf('=');
  const beforeEq = clause.slice(0, firstEq);
  const colonIdx = beforeEq.lastIndexOf(':');
  const before = colonIdx >= 0 ? clause.slice(0, colonIdx + 1) : '';
  const lead = clause.slice(before.length, firstEq).trim();
  if (!lead || lead.length > 80) return null;
  const steps = clause
    .slice(firstEq + 1)
    .split('=')
    .map((s) => s.trim().replace(/[;]+$/, ''))
    .filter((s) => s.length > 0);
  if (steps.length < 2) return null;
  // Every step must be an expression (digits or operators), balanced — a
  // sentence that merely CONTAINS two scattered `=` signs stays prose.
  for (const step of steps) {
    if (!STEP_OP_RE.test(step)) return null;
    if (!balancedParens(step)) return null;
    if (step.length > 90) return null;
  }
  return { before, lead, steps };
}

/**
 * Split text so worked chains with ≥2 `=` (e.g. `P2 = P1×(V1/V2)^n = 110×…
 * = 1191.3 kPa`) can render as aligned step blocks while the surrounding prose
 * stays prose. Clause-scoped: sentences split at `;` so `…= 43.7 kPa; convert
 * with h = a/b = 4.65 m.` yields two chains with the connective kept as text.
 */
export function splitEquationChain(text: string): ChainPart[] {
  const parts: ChainPart[] = [];
  let buf = '';
  const flush = (): void => {
    if (buf) { parts.push({ kind: 'text', value: buf }); buf = ''; }
  };
  for (const span of splitSpans(text)) {
    if (!isMathContext(span) || (span.match(/=/g) ?? []).length < 2) {
      buf += span;
      continue;
    }
    // Clause split on ';' — separators stay with the preceding clause.
    const clauses: string[] = [];
    let start = 0;
    for (let k = 0; k < span.length; k++) {
      if (span[k] === ';') { clauses.push(span.slice(start, k + 1)); start = k + 1; }
    }
    if (start < span.length) clauses.push(span.slice(start));
    for (const clause of clauses) {
      const chain = tryChain(clause);
      if (!chain) { buf += clause; continue; }
      buf += chain.before;
      flush();
      parts.push({ kind: 'chain', lead: chain.lead, steps: chain.steps });
      // Whitespace/`; ` between this chain and what follows was consumed by
      // trim; re-seed the buffer with a single separator space for flow.
      if (/[\s;]$/.test(clause)) buf += ' ';
    }
  }
  flush();
  return parts.length ? parts : [{ kind: 'text', value: text }];
}

// ---------------------------------------------------------------------------
// Rehype plugin for lesson bodies (ReactMarkdown pipelines)
// ---------------------------------------------------------------------------

/** Tailwind classes for the emitted elements. Sub/sup are sized at 75% with
 *  relative offsets + leading-none so they can NEVER stretch line boxes. */
export const TT_SUP_CLASS = 'relative -top-[0.4em] align-baseline text-[75%] leading-none';
export const TT_SUB_CLASS = 'relative top-[0.25em] align-baseline text-[75%] leading-none';
export const TT_QTY_CLASS = 'whitespace-nowrap tabular-nums';

interface HastText {
  type: 'text';
  value: string;
}
interface HastElement {
  type: 'element';
  tagName: string;
  properties?: Record<string, unknown>;
  children: HastAny[];
}
interface HastParent {
  type: string;
  children: HastAny[];
}
type HastAny = HastText | HastElement | HastParent;

/** Tags whose subtree must never be retokenized (verbatim/code/interactive),
 *  plus MathML and existing sub/sup. KaTeX output is skipped by class. */
const SKIP_TAGS = new Set([
  'code', 'pre', 'a', 'script', 'style', 'sub', 'sup', 'math', 'svg', 'textarea', 'kbd', 'samp',
]);

function isKatexElement(el: HastElement): boolean {
  const cls = el.properties?.className;
  const list = Array.isArray(cls) ? cls.map(String) : typeof cls === 'string' ? cls.split(' ') : [];
  return list.some((c) => c === 'katex' || c.startsWith('katex-') || c === 'math');
}

function segmentToHast(seg: Segment): HastAny {
  switch (seg.kind) {
    case 'sup':
    case 'sub':
      return {
        type: 'element',
        tagName: seg.kind,
        properties: { className: (seg.kind === 'sup' ? TT_SUP_CLASS : TT_SUB_CLASS).split(' ') },
        children: [{ type: 'text', value: seg.value }],
      };
    case 'quantity':
      return {
        type: 'element',
        tagName: 'span',
        properties: { className: TT_QTY_CLASS.split(' ') },
        children: [{ type: 'text', value: seg.value }],
      };
    default:
      return { type: 'text', value: seg.value };
  }
}

function walkHast(node: HastAny): void {
  if (!node || typeof node !== 'object' || !('children' in node) || !Array.isArray(node.children)) {
    return;
  }
  if (node.type === 'element') {
    const el = node as HastElement;
    if (SKIP_TAGS.has(el.tagName) || isKatexElement(el)) return;
  }
  const kids = node.children;
  for (let idx = 0; idx < kids.length; idx++) {
    const child = kids[idx]!;
    if (child.type === 'text') {
      const value = (child as HastText).value;
      const segs = formatTechnicalText(value);
      if (segs.length === 1 && segs[0]!.kind === 'text') continue;
      const replacement = segs.map(segmentToHast);
      kids.splice(idx, 1, ...replacement);
      idx += replacement.length - 1;
    } else {
      walkHast(child);
    }
  }
}

/**
 * Rehype plugin: map hast TEXT nodes through the tokenizer so lesson prose
 * gets the same typographic upgrade as question surfaces. Mount AFTER
 * rehypeKatex — authored `$...$` math keeps rendering through KaTeX exactly
 * as today (its output subtree is skipped wholesale).
 */
export function rehypeTechnicalText(): (tree: unknown) => void {
  return (tree: unknown) => {
    walkHast(tree as HastParent);
  };
}
