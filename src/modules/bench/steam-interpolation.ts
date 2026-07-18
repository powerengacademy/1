/**
 * @module modules/bench/steam-interpolation
 *
 * The pure math engine behind the Instrument Bench's Steam-Table Interpolator.
 *
 * On exam day a candidate reads a saturated-steam table and, when their pressure
 * or temperature falls BETWEEN two printed rows, linearly interpolates the
 * property they need (hf, hg, hfg, vf, vg, …). This module does exactly that —
 * and, crucially, records the WORKED derivation so the UI can SHOW ITS WORK the
 * way a good instructor would: name the two bracketing rows, compute the
 * interpolation fraction, substitute into the formula, and read the result.
 *
 * It is deliberately DECOUPLED from any specific dataset: it operates on the
 * generic `{ columns, rows }` shape of a `CodeLookupEntry` of kind `'table'`
 * (the real IAPWS-IF97 saturated-steam tables live in data/code-lookup-data.ts
 * and are imported read-only by the caller). No property data is invented here.
 *
 * Contract:
 *  - Pure + deterministic. No I/O, no clock, no randomness.
 *  - NEVER extrapolates. A target outside the table's key range returns an
 *    out-of-range result with `value: null` — honesty over a plausible-looking
 *    wrong number is the whole point of a safety-facing tool.
 *  - Full precision is kept internally; rounding is a DISPLAY concern the caller
 *    applies via `formatNumber` (or its own choice).
 */

/** The minimal table shape this engine needs — structurally a `CodeLookupEntry`
 *  of kind `'table'`, but narrowed so the engine never depends on the data
 *  module. */
export interface InterpolationTable {
  columns: string[];
  rows: (string | number)[][];
}

/** One line of the worked derivation, ready to typeset. `math` strings are
 *  rendered through <TechnicalText math> / <TechnicalBlock>; a chain string
 *  (≥2 `=`) becomes an aligned equation block. */
export interface InterpolationStep {
  /** Short plain-language label for the step (the instructor's voice). */
  label: string;
  /** The math for this step, in the bank's plain-text convention (renders via
   *  TechnicalText/TechnicalBlock). Absent for a purely narrative step. */
  math?: string;
}

/** The full result of an interpolation request. */
export interface InterpolationResult {
  /** 'ok' — interpolated between two rows. 'exact' — the target landed on a
   *  printed row (no arithmetic needed). 'below'/'above' — out of table range
   *  (never extrapolated). 'error' — a malformed request (unknown column, etc.). */
  status: 'ok' | 'exact' | 'below' | 'above' | 'error';
  /** The interpolated (or exact) column value at the target, full precision.
   *  Null for any non-computable status. */
  value: number | null;
  /** The lower bracketing row's key + column value (the row at or below target). */
  lower: { key: number; value: number } | null;
  /** The upper bracketing row's key + column value (the row at or above target). */
  upper: { key: number; value: number } | null;
  /** Interpolation fraction (target − keyLo)/(keyHi − keyLo), 0..1. 0 for an
   *  exact low-row hit; null when out of range or errored. */
  fraction: number | null;
  /** The resolved key-column label (e.g. "Pressure (kPa)"). */
  keyLabel: string;
  /** The resolved value-column label (e.g. "hf (kJ/kg)"). */
  columnLabel: string;
  /** The worked, human-readable derivation (empty for error/out-of-range). */
  steps: InterpolationStep[];
  /** Set for status 'error' — why the request could not be served. */
  message?: string;
  /** The table's key range [min, max], for out-of-range copy. */
  range: { min: number; max: number } | null;
}

/** Resolve a column label to its index. Accepts an exact label ("hf (kJ/kg)")
 *  or a loose token ("hf") matched against the leading symbol of each header. */
export function resolveColumnIndex(columns: string[], column: string): number {
  const wanted = column.trim().toLowerCase();
  // Exact header match first.
  const exact = columns.findIndex((c) => c.trim().toLowerCase() === wanted);
  if (exact !== -1) return exact;
  // Otherwise match the leading symbol token before the unit parenthesis:
  // "hf (kJ/kg)" -> "hf".
  return columns.findIndex((c) => {
    const symbol = c.split('(')[0]!.trim().toLowerCase();
    return symbol === wanted;
  });
}

/** The numeric key column is column 0 by convention in these tables (Pressure
 *  or Sat. Temp is always the first, sorted-ascending column). */
const KEY_INDEX = 0;

/** Parse a cell to a finite number, or null if it isn't numeric. */
function toNumber(cell: string | number | undefined): number | null {
  if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null;
  if (typeof cell === 'string') {
    const n = Number(cell.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Sensible display rounding: property tables span 6 orders of magnitude
 * (vf ≈ 0.001, hfg ≈ 2250), so a fixed decimal count is wrong. Keep ~5
 * significant figures, trimming trailing zeros — matches how the printed tables
 * read. Full precision stays in the returned `value`.
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  // Small quantities (specific volumes): fixed-decimal keeps the leading zeros
  // readable where sig-fig rounding would print scientific notation.
  if (abs < 1) {
    const s = n.toFixed(6);
    return s.replace(/0+$/, '').replace(/\.$/, '');
  }
  // Otherwise 5 significant figures, trailing zeros trimmed.
  const rounded = Number(n.toPrecision(5));
  return String(rounded);
}

/**
 * Linearly interpolate `column`'s value at `target` in `table`, where `target`
 * is a value of the (ascending, first-column) KEY — pressure or temperature.
 *
 * Returns the value plus the fully worked derivation. Never extrapolates: a
 * target below/above the table range yields an out-of-range result.
 */
export function interpolate(
  table: InterpolationTable,
  target: number,
  column: string,
): InterpolationResult {
  const keyLabel = table.columns[KEY_INDEX] ?? 'Key';
  const colIndex = resolveColumnIndex(table.columns, column);
  const columnLabel = colIndex === -1 ? column : table.columns[colIndex]!;

  const base = (): Omit<InterpolationResult, 'status' | 'value' | 'fraction'> => ({
    lower: null,
    upper: null,
    keyLabel,
    columnLabel,
    steps: [],
    range: null,
  });

  if (colIndex === -1) {
    return {
      ...base(),
      status: 'error',
      value: null,
      fraction: null,
      message: `No column "${column}" in this table.`,
    };
  }
  if (colIndex === KEY_INDEX) {
    return {
      ...base(),
      status: 'error',
      value: null,
      fraction: null,
      message: 'Pick a property column — the key column is what you look it up BY.',
    };
  }
  if (!Number.isFinite(target)) {
    return {
      ...base(),
      status: 'error',
      value: null,
      fraction: null,
      message: 'Enter a numeric target value.',
    };
  }

  // Build the clean (key, value) series, dropping any non-numeric rows, and
  // guarantee ascending key order (the tables already are, but never assume).
  const series = table.rows
    .map((r) => ({ key: toNumber(r[KEY_INDEX]), value: toNumber(r[colIndex]) }))
    .filter((p): p is { key: number; value: number } => p.key !== null && p.value !== null)
    .sort((a, b) => a.key - b.key);

  if (series.length < 2) {
    return {
      ...base(),
      status: 'error',
      value: null,
      fraction: null,
      message: 'This table does not have enough numeric rows to interpolate.',
    };
  }

  const min = series[0]!.key;
  const max = series[series.length - 1]!.key;
  const range = { min, max };

  // Out of range — never extrapolate.
  if (target < min) {
    return { ...base(), status: 'below', value: null, fraction: null, range };
  }
  if (target > max) {
    return { ...base(), status: 'above', value: null, fraction: null, range };
  }

  // Exact hit on a printed row — no interpolation needed. Say so.
  const exact = series.find((p) => p.key === target);
  if (exact) {
    return {
      ...base(),
      status: 'exact',
      value: exact.value,
      fraction: 0,
      lower: exact,
      upper: exact,
      range,
      steps: [
        {
          label: `${target} is a printed row — read it straight off the table, no interpolation needed.`,
          math: `${columnLabel} = ${formatNumber(exact.value)}`,
        },
      ],
    };
  }

  // Find the bracketing rows: the last row at/below target and the first above.
  let loIndex = 0;
  for (let i = 0; i < series.length - 1; i++) {
    if (series[i]!.key <= target && target <= series[i + 1]!.key) {
      loIndex = i;
      break;
    }
  }
  const lower = series[loIndex]!;
  const upper = series[loIndex + 1]!;

  const fraction = (target - lower.key) / (upper.key - lower.key);
  const value = lower.value + fraction * (upper.value - lower.value);

  // The worked derivation — the "show its work" promise. Keys are typeset in
  // the bank's plain-text math convention so TechnicalText/TechnicalBlock render
  // real minus/× glyphs and the equation chain aligns on `=`.
  const keySym = keyLabel.split('(')[0]!.trim() || 'x';
  const steps: InterpolationStep[] = [
    {
      label: `${target} falls between two printed rows — bracket it.`,
      math: `${keySym} = ${formatNumber(lower.key)} → ${columnLabel} = ${formatNumber(lower.value)}`,
    },
    {
      label: 'and the row above',
      math: `${keySym} = ${formatNumber(upper.key)} → ${columnLabel} = ${formatNumber(upper.value)}`,
    },
    {
      label: 'Interpolation fraction — how far the target sits between the rows',
      math: `f = (${formatNumber(target)} − ${formatNumber(lower.key)}) / (${formatNumber(upper.key)} − ${formatNumber(lower.key)}) = ${formatFraction(fraction)}`,
    },
    {
      label: 'Substitute into the linear-interpolation formula',
      math: `${columnLabel} = ${formatNumber(lower.value)} + ${formatFraction(fraction)} × (${formatNumber(upper.value)} − ${formatNumber(lower.value)}) = ${formatNumber(value)}`,
    },
  ];

  return {
    status: 'ok',
    value,
    lower,
    upper,
    fraction,
    keyLabel,
    columnLabel,
    steps,
    range,
  };
}

/** The interpolation fraction reads best at 4 decimals (it's dimensionless and
 *  usually 0.0–1.0); trailing zeros trimmed. */
export function formatFraction(f: number): string {
  if (!Number.isFinite(f)) return '—';
  const s = f.toFixed(4);
  return s.replace(/0+$/, '').replace(/\.$/, '');
}
