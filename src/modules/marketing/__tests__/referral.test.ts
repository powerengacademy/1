import { describe, it, expect } from 'vitest';
import {
  REFERRAL_CODE_LENGTH,
  generateReferralCode,
  isValidReferralCode,
  normalizeReferralCode,
} from '../referral';

describe('referral: generateReferralCode', () => {
  it('produces a code of the default length using the safe alphabet', () => {
    const code = generateReferralCode();
    expect(code).toHaveLength(REFERRAL_CODE_LENGTH);
    expect(code).toMatch(/^[A-Z2-9]+$/);
    // no ambiguous characters
    expect(code).not.toMatch(/[O0I1L]/);
  });

  it('is deterministic with an injected rng', () => {
    const rng = () => 0; // always first char of the alphabet ('A')
    expect(generateReferralCode(4, rng)).toBe('AAAA');
  });

  it('honours a custom length', () => {
    expect(generateReferralCode(12)).toHaveLength(12);
  });
});

describe('referral: normalize + validate', () => {
  it('normalizes by trimming and upper-casing', () => {
    expect(normalizeReferralCode('  ab2c3d4e ')).toBe('AB2C3D4E');
  });

  it('validates structurally-correct codes after normalization', () => {
    const code = generateReferralCode();
    expect(isValidReferralCode(code.toLowerCase())).toBe(true);
  });

  it('rejects wrong length and ambiguous characters', () => {
    expect(isValidReferralCode('ABC')).toBe(false); // too short
    expect(isValidReferralCode('ABCD0FGH')).toBe(false); // contains 0
    expect(isValidReferralCode('ABCD1FGH')).toBe(false); // contains 1
  });
});
