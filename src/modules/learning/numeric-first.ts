/**
 * Numeric-first guided practice — pure detection + matching (no React, no IO).
 *
 * The pedagogy (content audit): recognizing "9 810 J" among four options is a
 * different — easier — skill than PRODUCING 9810 from the givens, and the exam
 * hall tests the second. So the lesson runner's guided practice asks for the
 * number FIRST, then reveals the options with the learner's value carried
 * across. This module is the pure half: deciding which questions qualify
 * (isNumericQuestion) and mapping a typed value onto an option
 * (matchNumericAnswer). The typed value is client-side pedagogy only — grading
 * and persistence stay selectedIndex-based, untouched.
 *
 * Parsing is deliberately CONSERVATIVE. A false negative just means the
 * question renders exactly as today (options first); a false positive would
 * put a "work it out" prompt on a prose question. So an option only counts as
 * numeric when it is a bare quantity — a number (thousands grouped by spaces
 * or commas, e.g. "50 929" / "1,191.3") plus at most a SHORT unit suffix
 * ("kPa", "m of water", "°C") — never substantial prose. Scientific notation
 * ("4.65 × 10³") is out of scope for now: those questions simply keep the
 * options-first flow.
 */

/** Relative tolerance for matching a typed value to an option — 0.5% covers
 *  rounding differences (9800 vs 9810) without ever crossing between two
 *  legitimately distinct answer options. */
export const NUMERIC_MATCH_TOLERANCE = 0.005;

/** How many options must parse as numeric quantities before the question is
 *  treated as a calculation question. */
const MIN_NUMERIC_OPTIONS = 3;

/** A leading "approximately" marker — accepted and ignored on both sides. */
const APPROX_RE = /^[~≈]\s*/;

/**
 * The leading number token: sign, then EITHER properly 3-digit-grouped
 * thousands (space / NBSP / narrow-NBSP, or commas — never mixed) OR plain
 * digits, with an optional decimal part. Alternation order matters: grouped
 * forms are tried before plain so "50 929" reads as one number, not "50".
 */
const NUMBER_TOKEN_RE =
  /^[-+]?(?:\d{1,3}(?:[ \u00A0\u202F]\d{3})+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)/;

/**
 * A unit "word": starts letter-ish (never a digit — so "1 2" can't read the
 * "2" as a unit), then unit-y characters (m³, kJ/kg, °C, m/s², rpm, %, Ω).
 * Commas, colons and dashes-between-numbers stay excluded on purpose: "10:1"
 * and "3–5 years" are not quantities.
 */
const UNIT_WORD = String.raw`[A-Za-z°%µμΩ][A-Za-z0-9°%µμΩ¹²³·/^().\-]*`;
/** Up to three unit words ("m of water"), short overall — prose fails here. */
const UNIT_SUFFIX_RE = new RegExp(String.raw`^${UNIT_WORD}(?:\s${UNIT_WORD}){0,2}$`);
const UNIT_SUFFIX_MAX_LENGTH = 15;

/** The character a unit suffix may START with (letter-ish, never a digit). */
const UNIT_START_RE = /^[A-Za-z°%µμΩ]/;

/** The parsed leading number and whatever text follows it. */
function readNumber(text: string): { value: number; rest: string } | null {
  const src = text.replace(APPROX_RE, '');
  const m = NUMBER_TOKEN_RE.exec(src);
  if (!m) return null;
  const raw = m[0];
  const value = Number(raw.replace(/[ ,\u00A0\u202F]/g, ''));
  if (!Number.isFinite(value)) return null;
  return { value, rest: src.slice(raw.length) };
}

/**
 * Parse an OPTION as a numeric quantity: the whole string must be a number
 * plus at most a short unit suffix. Returns the value, or null when the
 * option is prose / malformed / more than a bare quantity.
 */
export function parseOptionQuantity(option: string): number | null {
  const token = readNumber(option.trim());
  if (!token) return null;
  const rest = token.rest;
  if (rest === '') return token.value;
  // A rest that CONTINUES the number (",34", ".5", "–5") means the string
  // isn't a well-formed quantity — reject rather than misread "12,34" as 12.
  if (!/^\s/.test(rest) && !UNIT_START_RE.test(rest)) return null;
  const unit = rest.trim();
  if (unit.length > UNIT_SUFFIX_MAX_LENGTH) return null;
  return UNIT_SUFFIX_RE.test(unit) ? token.value : null;
}

/**
 * Parse the LEARNER'S typed value. More lenient than the option parser — any
 * trailing unit text is simply ignored ("9810 joules of energy" → 9810) —
 * but never guesses: a rest that reads as more digits ("50 92", "12,34",
 * "9.81.2") is unparseable rather than silently truncated.
 */
export function parseLearnerValue(input: string): number | null {
  const token = readNumber(input.trim());
  if (!token) return null;
  const rest = token.rest;
  if (rest === '') return token.value;
  if (/^\s/.test(rest)) {
    return /^\s+[0-9.]/.test(rest) ? null : token.value;
  }
  return UNIT_START_RE.test(rest) ? token.value : null;
}

/**
 * Should this question get the numeric-first stage? True when at least
 * MIN_NUMERIC_OPTIONS of its options parse as bare numeric quantities —
 * a conservative bar that keeps prose MCQs byte-identical to today.
 */
export function isNumericQuestion(question: { options: readonly string[] }): boolean {
  let numeric = 0;
  for (const option of question.options) {
    if (parseOptionQuantity(option) !== null) numeric += 1;
  }
  return numeric >= MIN_NUMERIC_OPTIONS;
}

/** |value − option| within the relative tolerance (tiny epsilon absorbs FP
 *  noise at the exact boundary). A zero option only matches exactly — there
 *  is no meaningful relative band around 0. */
function withinTolerance(value: number, option: number): boolean {
  if (option === 0) return value === 0;
  return Math.abs(value - option) <= (NUMERIC_MATCH_TOLERANCE + 1e-12) * Math.abs(option);
}

export interface NumericAnswerMatch {
  /** The single option within tolerance of the typed value — null when the
   *  input was unparseable, matched nothing, or matched 2+ options (two close
   *  options must NEVER be guessed between). */
  matchedIndex: number | null;
  /** The parsed typed value, or null when unparseable (units ignored). */
  parsed: number | null;
}

/**
 * Match the learner's typed value against the options. Thousands spaces/commas
 * and a leading ~ are accepted; any unit text is ignored for matching (no unit
 * conversion is attempted — "1.19 MPa" will not match "1191.3 kPa", which is
 * honest: the no-match line invites a rethink). Exactly one option within the
 * 0.5% relative tolerance wins; zero or 2+ candidates return null.
 */
export function matchNumericAnswer(input: string, options: readonly string[]): NumericAnswerMatch {
  const parsed = parseLearnerValue(input);
  if (parsed === null) return { matchedIndex: null, parsed: null };
  const hits: number[] = [];
  for (let i = 0; i < options.length; i += 1) {
    const optionValue = parseOptionQuantity(options[i] ?? '');
    if (optionValue !== null && withinTolerance(parsed, optionValue)) hits.push(i);
  }
  return { matchedIndex: hits.length === 1 ? (hits[0] ?? null) : null, parsed };
}
