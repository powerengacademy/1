import { describe, expect, it } from 'vitest';
import {
  CLASS_LEVELS,
  ClassLevel,
  PASS_MARK,
  Profile,
  clampMastery,
  masteryTone,
} from '@/contracts';

describe('domain constants', () => {
  it('uses the 65% SOPEEC pass mark', () => {
    expect(PASS_MARK).toBe(0.65);
  });

  it('orders the class ladder 5th -> 1st then specialties', () => {
    expect(CLASS_LEVELS[0]).toBe('5th');
    expect(CLASS_LEVELS).toContain('refrigeration');
  });
});

describe('masteryTone', () => {
  it('maps scores to gauge zones (unified on the 65 pass line, audit C3c)', () => {
    // GOOD >= 80 (solid), MID >= 65 (above the pass line, amber→green), <65 low.
    expect(masteryTone(85)).toBe('good');
    expect(masteryTone(80)).toBe('good');
    expect(masteryTone(70)).toBe('mid'); // above the 65 line but not yet solid
    expect(masteryTone(65)).toBe('mid'); // exactly on the pass line
    expect(masteryTone(64)).toBe('low'); // below the pass line = a hole
    expect(masteryTone(45)).toBe('low'); // was 'mid' under the old 45 line
    expect(masteryTone(20)).toBe('low');
    expect(masteryTone(0)).toBe('empty');
  });

  it('clamps out-of-range scores', () => {
    expect(clampMastery(150)).toBe(100);
    expect(clampMastery(-5)).toBe(0);
  });
});

describe('Zod contracts', () => {
  it('parses a valid Profile', () => {
    const parsed = Profile.parse({
      id: '00000000-0000-0000-0000-000000000000',
      fullName: 'Jordan Engineer',
      displayName: null,
      avatarUrl: null,
      locale: 'en',
      role: 'student',
      targetClass: '4th',
      examDate: '2026-09-01',
      goal: null,
      onboardedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(parsed.targetClass).toBe('4th');
  });

  it('rejects an invalid class level', () => {
    expect(ClassLevel.safeParse('6th').success).toBe(false);
  });
});
