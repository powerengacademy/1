import { describe, expect, it } from 'vitest';
import {
  loginSchema,
  magicLinkSchema,
  classStepSchema,
  signupSchema,
  updateProfileSchema,
} from '../schemas';
import { isOnboarded } from '../mappers';

describe('loginSchema', () => {
  it('accepts a valid email + password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true);
  });
  it('rejects a bad email', () => {
    expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false);
  });
});

describe('signupSchema', () => {
  it('requires an 8+ char password and a name', () => {
    expect(
      signupSchema.safeParse({ fullName: 'Jo', email: 'a@b.com', password: 'longenough' }).success,
    ).toBe(true);
    expect(
      signupSchema.safeParse({ fullName: 'Jo', email: 'a@b.com', password: 'short' }).success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({ fullName: '', email: 'a@b.com', password: 'longenough' }).success,
    ).toBe(false);
  });
});

describe('magicLinkSchema', () => {
  it('validates the email only', () => {
    expect(magicLinkSchema.safeParse({ email: 'a@b.com' }).success).toBe(true);
    expect(magicLinkSchema.safeParse({ email: '' }).success).toBe(false);
  });
});

describe('classStepSchema', () => {
  it('requires a valid class level and accepts empty optional fields', () => {
    expect(
      classStepSchema.safeParse({ targetClass: '4th', examDate: '', goal: '' }).success,
    ).toBe(true);
    expect(classStepSchema.safeParse({ targetClass: '6th' }).success).toBe(false);
  });
  it('validates exam date format when present', () => {
    expect(classStepSchema.safeParse({ targetClass: '4th', examDate: '2026-09-01' }).success).toBe(
      true,
    );
    expect(classStepSchema.safeParse({ targetClass: '4th', examDate: 'Sept 1' }).success).toBe(
      false,
    );
  });
});

describe('updateProfileSchema', () => {
  it('accepts an empty target class (clear) and a valid one', () => {
    expect(updateProfileSchema.safeParse({ targetClass: '' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ targetClass: '3rd' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ targetClass: 'bogus' }).success).toBe(false);
  });
});

describe('isOnboarded', () => {
  it('is true only when onboardedAt is set', () => {
    expect(isOnboarded(null)).toBe(false);
    expect(isOnboarded({ onboardedAt: null })).toBe(false);
    expect(isOnboarded({ onboardedAt: '2026-01-01T00:00:00.000Z' })).toBe(true);
  });
});
