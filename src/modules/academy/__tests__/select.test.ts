import { describe, expect, it } from 'vitest';
import {
  orderEnrolled,
  orderManaged,
  resolveAcademyLanding,
  type EnrolledClass,
  type ManagedCourse,
} from '../select';
import type { ClassLevel } from '@/contracts';

const mk = (classLevel: ClassLevel, isActive: boolean, progressPct = 0): EnrolledClass => ({
  classLevel,
  slug: `${classLevel}-slug`,
  title: `${classLevel} class`,
  isActive,
  progressPct,
  examDate: null,
});

const href = (): string => '/learn';

describe('orderEnrolled', () => {
  it('puts the active class first', () => {
    const out = orderEnrolled([mk('3rd', false), mk('4th', true)]);
    expect(out[0]?.classLevel).toBe('4th');
  });

  it('orders the remaining classes along the SOPEEC ladder (5th -> 1st)', () => {
    const out = orderEnrolled([mk('2nd', false), mk('4th', false), mk('3rd', false)]);
    expect(out.map((c) => c.classLevel)).toEqual(['4th', '3rd', '2nd']);
  });
});

const mkManaged = (
  classLevel: ClassLevel,
  isActive: boolean,
  hasEnrollmentRow: boolean,
): ManagedCourse => ({
  ...mk(classLevel, isActive),
  courseId: `${classLevel}-course`,
  hasEnrollmentRow,
  lessonAccess: true,
  source: hasEnrollmentRow ? 'enrollment' : 'plan',
});

describe('orderManaged', () => {
  it('orders like the academy list (active first, then the ladder) and preserves fields', () => {
    const out = orderManaged([
      mkManaged('3rd', false, true),
      mkManaged('4th', true, false),
    ]);
    expect(out.map((c) => c.classLevel)).toEqual(['4th', '3rd']);
    // Management-specific fields survive the ordering pass.
    expect(out[0]?.source).toBe('plan');
    expect(out[0]?.hasEnrollmentRow).toBe(false);
    expect(out[1]?.hasEnrollmentRow).toBe(true);
    expect(out[1]?.courseId).toBe('3rd-course');
  });
});

describe('resolveAcademyLanding', () => {
  it('no enrolled class -> choose (send to onboarding)', () => {
    expect(resolveAcademyLanding([], href)).toEqual({ kind: 'choose' });
  });

  it('exactly one class -> enter (deep-link, no extra click)', () => {
    expect(resolveAcademyLanding([mk('4th', true)], href)).toEqual({
      kind: 'enter',
      href: '/learn',
    });
  });

  it('two or more classes -> list (show My Academy)', () => {
    expect(resolveAcademyLanding([mk('4th', true), mk('3rd', false)], href)).toEqual({
      kind: 'list',
    });
  });
});
