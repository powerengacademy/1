import { describe, it, expect } from 'vitest';
import {
  isNumericQuestion,
  matchNumericAnswer,
  parseLearnerValue,
  parseOptionQuantity,
} from '../numeric-first';

/** The audit's canonical example: producing 9810, not recognizing "9 810 J". */
const PE_OPTIONS = ['981 J', '9 810 J', '98 100 J', '9.81 J'];

const PROSE_OPTIONS = [
  'Heated above its boiling point at the given pressure',
  'At the temperature of vaporization for its pressure, with no superheat',
  'Mixed with liquid water droplets in suspension',
  'Cooled below its condensation point',
];

describe('parseOptionQuantity', () => {
  it('parses bare numbers and number-plus-unit quantities', () => {
    expect(parseOptionQuantity('16.0')).toBe(16);
    expect(parseOptionQuantity('4.65 m')).toBe(4.65);
    expect(parseOptionQuantity('1191.3 kPa')).toBe(1191.3);
    expect(parseOptionQuantity('9810J')).toBe(9810); // no space before the unit
    expect(parseOptionQuantity('65%')).toBe(65);
    expect(parseOptionQuantity('-40 °C')).toBe(-40);
    expect(parseOptionQuantity('0.0075 m³/s')).toBe(0.0075);
    expect(parseOptionQuantity('12 kJ/kg')).toBe(12);
    expect(parseOptionQuantity('4.65 m of water')).toBe(4.65); // multi-word unit
    expect(parseOptionQuantity('~1200 kPa')).toBe(1200); // leading approx marker
    expect(parseOptionQuantity('.5 m')).toBe(0.5);
  });

  it('parses thousands grouped by spaces or commas', () => {
    expect(parseOptionQuantity('50 929 kPa')).toBe(50929);
    expect(parseOptionQuantity('50,929 kPa')).toBe(50929);
    expect(parseOptionQuantity('1 191.3 kPa')).toBe(1191.3);
    expect(parseOptionQuantity('2 500 000 kg')).toBe(2500000);
  });

  it('rejects prose, malformed grouping, and non-quantity shapes', () => {
    expect(parseOptionQuantity(PROSE_OPTIONS[0]!)).toBeNull();
    // A number LEADING prose is not a bare quantity.
    expect(parseOptionQuantity('2 valves per boiler plus the superheater drain')).toBeNull();
    expect(parseOptionQuantity('10:1')).toBeNull(); // ratio, not a quantity
    expect(parseOptionQuantity('12,34')).toBeNull(); // malformed grouping — never misread as 12
    expect(parseOptionQuantity('1234,567')).toBeNull();
    expect(parseOptionQuantity('50 92')).toBeNull(); // "92" is not a 3-digit group nor a unit
    expect(parseOptionQuantity('1 in 4')).toBeNull(); // digit-led "unit" word rejected
    expect(parseOptionQuantity('approximately 1200 kPa')).toBeNull(); // words before the number
    expect(parseOptionQuantity('')).toBeNull();
    expect(parseOptionQuantity('kPa')).toBeNull();
  });
});

describe('parseLearnerValue', () => {
  it('accepts thousands separators, a leading ~, and surrounding whitespace', () => {
    expect(parseLearnerValue('9810')).toBe(9810);
    expect(parseLearnerValue('  9 810  ')).toBe(9810);
    expect(parseLearnerValue('9,810')).toBe(9810);
    expect(parseLearnerValue('~9810')).toBe(9810);
    expect(parseLearnerValue('-40')).toBe(-40);
    expect(parseLearnerValue('.5')).toBe(0.5);
  });

  it('ignores trailing unit text of any length', () => {
    expect(parseLearnerValue('9810 J')).toBe(9810);
    expect(parseLearnerValue('9810J')).toBe(9810);
    expect(parseLearnerValue('9810 joules of potential energy')).toBe(9810);
    expect(parseLearnerValue('1191.3 kPa')).toBe(1191.3);
  });

  it('never guesses on malformed numbers', () => {
    expect(parseLearnerValue('dunno')).toBeNull();
    expect(parseLearnerValue('')).toBeNull();
    expect(parseLearnerValue('12,34')).toBeNull(); // not silently 12
    expect(parseLearnerValue('9.81.2')).toBeNull(); // not silently 9.81
    expect(parseLearnerValue('50 92')).toBeNull(); // not silently 50
    expect(parseLearnerValue('1 234 5')).toBeNull();
  });
});

describe('isNumericQuestion', () => {
  it('detects all-numeric option sets (with and without units)', () => {
    expect(isNumericQuestion({ options: PE_OPTIONS })).toBe(true);
    expect(isNumericQuestion({ options: ['16.0', '18.2', '20.4', '22.6'] })).toBe(true);
    expect(isNumericQuestion({ options: ['50 929 kPa', '25 465 kPa', '101 858 kPa', '12 732 kPa'] })).toBe(true);
    expect(isNumericQuestion({ options: ['-40 °C', '-35 °C', '0 °C', '40 °C'] })).toBe(true);
  });

  it('rejects prose option sets', () => {
    expect(isNumericQuestion({ options: PROSE_OPTIONS })).toBe(false);
  });

  it('mixed sets: needs at least 3 numeric options', () => {
    expect(
      isNumericQuestion({
        options: ['981 J', '9 810 J', PROSE_OPTIONS[0]!, PROSE_OPTIONS[1]!],
      }),
    ).toBe(false); // only 2 numeric
    expect(
      isNumericQuestion({
        options: ['981 J', '9 810 J', '98 100 J', PROSE_OPTIONS[0]!],
      }),
    ).toBe(true); // 3 numeric
  });

  it('a 2-option question can never qualify', () => {
    expect(isNumericQuestion({ options: ['16.0', '18.2'] })).toBe(false);
  });

  it('numbers leading prose do not count as numeric options', () => {
    expect(
      isNumericQuestion({
        options: [
          '2 valves on the drum and 1 on the superheater',
          '1 valve on the drum and 2 on the superheater',
          '3 valves on the drum and none elsewhere',
          '2 valves on the superheater only',
        ],
      }),
    ).toBe(false);
  });
});

describe('matchNumericAnswer', () => {
  it('matches an exact value to its option (units on options ignored for the learner)', () => {
    expect(matchNumericAnswer('9810', PE_OPTIONS)).toEqual({ matchedIndex: 1, parsed: 9810 });
    expect(matchNumericAnswer('981', PE_OPTIONS)).toEqual({ matchedIndex: 0, parsed: 981 });
    expect(matchNumericAnswer('9.81', PE_OPTIONS)).toEqual({ matchedIndex: 3, parsed: 9.81 });
  });

  it('accepts thousands-space and comma input forms', () => {
    const options = ['50 929 kPa', '25 465 kPa', '101 858 kPa', '12 732 kPa'];
    expect(matchNumericAnswer('50 929', options)).toEqual({ matchedIndex: 0, parsed: 50929 });
    expect(matchNumericAnswer('50,929', options)).toEqual({ matchedIndex: 0, parsed: 50929 });
    expect(matchNumericAnswer('50929', options)).toEqual({ matchedIndex: 0, parsed: 50929 });
  });

  it('ignores the unit the learner typed — value alone decides', () => {
    expect(matchNumericAnswer('9810 J', PE_OPTIONS).matchedIndex).toBe(1);
    expect(matchNumericAnswer('9810 kJ', PE_OPTIONS).matchedIndex).toBe(1); // no unit conversion — value match only
    expect(matchNumericAnswer('~9810', PE_OPTIONS).matchedIndex).toBe(1);
  });

  it('matches within the 0.5% relative tolerance, inclusive at the boundary', () => {
    // 9800 vs 9810 → 0.102% off → in.
    expect(matchNumericAnswer('9800', PE_OPTIONS).matchedIndex).toBe(1);
    // Exactly 0.5%: 1005 vs 1000.
    expect(matchNumericAnswer('1005', ['1000 kPa', '2000 kPa', '3000 kPa']).matchedIndex).toBe(0);
  });

  it('rejects values outside tolerance (parsed still reported)', () => {
    // 9760 vs 9810 → 0.51% off → out.
    expect(matchNumericAnswer('9760', PE_OPTIONS)).toEqual({ matchedIndex: null, parsed: 9760 });
    expect(matchNumericAnswer('1234', PE_OPTIONS)).toEqual({ matchedIndex: null, parsed: 1234 });
  });

  it('NEVER guesses between two options inside tolerance — ambiguity is null', () => {
    // 1191 sits within 0.5% of BOTH 1191.3 and 1191 — no pre-selection.
    expect(matchNumericAnswer('1191', ['1191.3 kPa', '1191 kPa', '500 kPa'])).toEqual({
      matchedIndex: null,
      parsed: 1191,
    });
  });

  it('a zero option matches exactly zero only', () => {
    const options = ['0 kPa', '10 kPa', '20 kPa'];
    expect(matchNumericAnswer('0', options).matchedIndex).toBe(0);
    expect(matchNumericAnswer('0.001', options).matchedIndex).toBeNull();
  });

  it('sign matters: -40 matches -40, not 40', () => {
    expect(matchNumericAnswer('-40', ['-40 °C', '-35 °C', '40 °C']).matchedIndex).toBe(0);
  });

  it('unparseable input returns null/null (the stage reveals options with no line)', () => {
    expect(matchNumericAnswer('dunno', PE_OPTIONS)).toEqual({ matchedIndex: null, parsed: null });
    expect(matchNumericAnswer('', PE_OPTIONS)).toEqual({ matchedIndex: null, parsed: null });
    expect(matchNumericAnswer('   ', PE_OPTIONS)).toEqual({ matchedIndex: null, parsed: null });
  });

  it('prose options are never match candidates', () => {
    expect(matchNumericAnswer('2', PROSE_OPTIONS)).toEqual({ matchedIndex: null, parsed: 2 });
  });
});
