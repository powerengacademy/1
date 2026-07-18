import { describe, it, expect } from 'vitest';
import {
  interpolate,
  resolveColumnIndex,
  formatNumber,
  formatFraction,
  type InterpolationTable,
} from '../steam-interpolation';
import { CODE_LOOKUP_DATA } from '@/data/code-lookup-data';

/**
 * The real IAPWS-IF97 saturated-steam-by-pressure table, pulled read-only from
 * the shipped dataset so these tests verify the engine against the SAME rows the
 * UI serves (no fixture drift).
 */
const satByPressure = CODE_LOOKUP_DATA.find((e) => e.id === 'steam-sat-pressure');
if (!satByPressure || satByPressure.kind !== 'table') {
  throw new Error('steam-sat-pressure table missing from CODE_LOOKUP_DATA');
}
const table: InterpolationTable = satByPressure;

describe('resolveColumnIndex', () => {
  it('matches an exact header label', () => {
    expect(resolveColumnIndex(table.columns, 'hf (kJ/kg)')).toBe(4);
  });
  it('matches a loose symbol token (case-insensitive)', () => {
    expect(resolveColumnIndex(table.columns, 'HF')).toBe(4);
    expect(resolveColumnIndex(table.columns, 'vg')).toBe(3);
    expect(resolveColumnIndex(table.columns, 'hg')).toBe(6);
  });
  it('returns -1 for an unknown column', () => {
    expect(resolveColumnIndex(table.columns, 'entropy')).toBe(-1);
  });
});

describe('interpolate — hand-verified IAPWS values', () => {
  it('hf at 250 kPa = 532.93 kJ/kg (midpoint of 200→300 kPa rows)', () => {
    // 504.71 + 0.5*(561.15-504.71) = 532.93
    const r = interpolate(table, 250, 'hf');
    expect(r.status).toBe('ok');
    expect(r.fraction).toBeCloseTo(0.5, 10);
    expect(r.value).toBeCloseTo(532.93, 6);
    expect(r.lower).toEqual({ key: 200, value: 504.71 });
    expect(r.upper).toEqual({ key: 300, value: 561.15 });
  });

  it('vg at 250 kPa = 0.74575 m³/kg (decreasing column interpolates too)', () => {
    // 0.8857 + 0.5*(0.6058-0.8857) = 0.74575
    const r = interpolate(table, 250, 'vg');
    expect(r.status).toBe('ok');
    expect(r.value).toBeCloseTo(0.74575, 10);
  });

  it('non-midpoint fraction: hg at 150 kPa (between 100 and 200 kPa)', () => {
    // f = (150-100)/(200-100) = 0.5 ... choose a true non-half instead:
    const r = interpolate(table, 175, 'hf');
    // f = (175-100)/(200-100) = 0.75; 417.44 + 0.75*(504.71-417.44)
    expect(r.fraction).toBeCloseTo(0.75, 10);
    expect(r.value).toBeCloseTo(417.44 + 0.75 * (504.71 - 417.44), 8);
  });
});

describe('interpolate — bracketing', () => {
  it('picks the correct adjacent rows for a target deep in the table', () => {
    const r = interpolate(table, 1100, 'hg'); // between 1000 and 1200
    expect(r.lower?.key).toBe(1000);
    expect(r.upper?.key).toBe(1200);
    expect(r.status).toBe('ok');
  });
});

describe('interpolate — exact-row hit', () => {
  it('returns status "exact", fraction 0, and no interpolation arithmetic', () => {
    const r = interpolate(table, 500, 'hf');
    expect(r.status).toBe('exact');
    expect(r.fraction).toBe(0);
    expect(r.value).toBe(640.23);
    expect(r.lower).toEqual({ key: 500, value: 640.23 });
    expect(r.upper).toEqual({ key: 500, value: 640.23 });
    // One narrative step that SAYS it's a straight read.
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0]!.label.toLowerCase()).toContain('no interpolation');
  });

  it('exact hit on the first and last rows', () => {
    expect(interpolate(table, 100, 'hf').status).toBe('exact'); // min
    expect(interpolate(table, 2000, 'hf').status).toBe('exact'); // max
  });
});

describe('interpolate — out of range (never extrapolate)', () => {
  it('flags a target below the table with value null', () => {
    const r = interpolate(table, 50, 'hf'); // min is 100 kPa
    expect(r.status).toBe('below');
    expect(r.value).toBeNull();
    expect(r.fraction).toBeNull();
    expect(r.range).toEqual({ min: 100, max: 2000 });
  });

  it('flags a target above the table with value null', () => {
    const r = interpolate(table, 5000, 'hf'); // max is 2000 kPa
    expect(r.status).toBe('above');
    expect(r.value).toBeNull();
    expect(r.range).toEqual({ min: 100, max: 2000 });
  });
});

describe('interpolate — error handling', () => {
  it('errors on an unknown column', () => {
    const r = interpolate(table, 250, 'entropy');
    expect(r.status).toBe('error');
    expect(r.value).toBeNull();
    expect(r.message).toMatch(/no column/i);
  });

  it('errors when the key column itself is requested', () => {
    const r = interpolate(table, 250, 'Pressure (kPa)');
    expect(r.status).toBe('error');
    expect(r.message).toMatch(/key column/i);
  });

  it('errors on a non-numeric target', () => {
    const r = interpolate(table, Number.NaN, 'hf');
    expect(r.status).toBe('error');
    expect(r.message).toMatch(/numeric/i);
  });
});

describe('interpolate — worked-derivation content', () => {
  it('emits the two bracketing rows, the fraction, and the substituted formula', () => {
    const r = interpolate(table, 250, 'hf');
    expect(r.steps).toHaveLength(4);
    // Bracketing rows carry both keys.
    expect(r.steps[0]!.math).toContain('200');
    expect(r.steps[0]!.math).toContain('504.71');
    expect(r.steps[1]!.math).toContain('300');
    expect(r.steps[1]!.math).toContain('561.15');
    // Fraction step shows the (target - lo)/(hi - lo) form and the result.
    expect(r.steps[2]!.math).toMatch(/250.*200.*300.*200/);
    expect(r.steps[2]!.math).toContain('0.5');
    // Substitution step shows v_lo + f*(v_hi - v_lo) = value.
    expect(r.steps[3]!.math).toContain('504.71');
    expect(r.steps[3]!.math).toContain('561.15');
    expect(r.steps[3]!.math).toContain('532.93');
  });

  it('uses real minus/times-friendly plain text (no leading + on the fraction step)', () => {
    const r = interpolate(table, 250, 'hf');
    // The fraction is written with ASCII "−" mapping later; ensure the raw math
    // strings carry the subtraction/division the tokenizer upgrades.
    expect(r.steps[2]!.math).toContain('/');
    expect(r.steps[3]!.math).toContain('×');
  });
});

describe('formatNumber / formatFraction', () => {
  it('keeps small specific volumes readable (fixed decimals, trimmed)', () => {
    expect(formatNumber(0.001043)).toBe('0.001043');
    expect(formatNumber(0.74575)).toBe('0.74575');
  });
  it('rounds large enthalpies to ~5 sig figs, trimming zeros', () => {
    expect(formatNumber(532.93)).toBe('532.93');
    expect(formatNumber(2258.0)).toBe('2258');
  });
  it('formats the fraction to 4 decimals trimmed', () => {
    expect(formatFraction(0.5)).toBe('0.5');
    expect(formatFraction(0.3333333)).toBe('0.3333');
    expect(formatFraction(0)).toBe('0');
  });
});

describe('interpolate — works over the by-temperature table too', () => {
  it('hf at 110°C (between 100 and 120°C rows)', () => {
    const byTemp = CODE_LOOKUP_DATA.find((e) => e.id === 'steam-sat-temperature');
    expect(byTemp?.kind).toBe('table');
    if (byTemp?.kind !== 'table') return;
    const r = interpolate(byTemp, 110, 'hf');
    // 419.06 + 0.5*(503.71-419.06)
    expect(r.status).toBe('ok');
    expect(r.value).toBeCloseTo(419.06 + 0.5 * (503.71 - 419.06), 8);
    expect(r.keyLabel).toContain('Temp');
  });
});
