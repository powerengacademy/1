import { describe, expect, it } from 'vitest';
import type { EntitlementSet, Entitlement } from '@/contracts';
import { resolveAccess, accessResolver, hasAnyAccess } from '../access-resolver';

const USER = '11111111-1111-1111-1111-111111111111';
const COURSE_A = '22222222-2222-2222-2222-222222222222';
const COURSE_B = '33333333-3333-3333-3333-333333333333';
const PAPER_X = '44444444-4444-4444-4444-444444444444';
const PAPER_Y = '55555555-5555-5555-5555-555555555555';
const NOW = Date.parse('2026-06-21T12:00:00.000Z');

function ent(partial: Partial<Entitlement> = {}): Entitlement {
  return {
    courseId: COURSE_A,
    paperId: null,
    source: 'level_pass',
    active: true,
    expiresAt: null,
    passGuaranteeUntil: null,
    ...partial,
  };
}

function set(partial: Partial<EntitlementSet> = {}): EntitlementSet {
  return {
    userId: USER,
    tier: 'free',
    allAccess: false,
    entitlements: [],
    practiceScope: null,
    ...partial,
  };
}

describe('resolveAccess', () => {
  it('grants every course on an active all-access subscription', () => {
    const s = set({ tier: 'all_access', allAccess: true });
    const r = resolveAccess(s, COURSE_A, null, { now: NOW });
    expect(r.hasAccess).toBe(true);
    expect(r.reason).toMatch(/full-access|all.access|career/i);
  });

  // Per-paper Practice scope (0029): the practice tier grants ONLY its bound paper.
  it('practice grants ONLY its bound paper, not other papers or courses', () => {
    const s = set({ tier: 'practice', practiceScope: { courseId: COURSE_A, paperId: PAPER_X } });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW }).hasAccess).toBe(true);
    expect(resolveAccess(s, COURSE_A, PAPER_Y, { now: NOW }).hasAccess).toBe(false);
    expect(resolveAccess(s, COURSE_B, PAPER_X, { now: NOW }).hasAccess).toBe(false);
  });

  it('practice with a null scope (legacy / unbound) grants nothing', () => {
    const s = set({ tier: 'practice', practiceScope: null });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW }).hasAccess).toBe(false);
  });

  it('a whole-course practice scope (paperId null) covers any paper in that course only', () => {
    const s = set({ tier: 'practice', practiceScope: { courseId: COURSE_A, paperId: null } });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW }).hasAccess).toBe(true);
    expect(resolveAccess(s, COURSE_B, PAPER_X, { now: NOW }).hasAccess).toBe(false);
  });

  it('excludePractice still walls the practice tier (lessons) even within its paper', () => {
    const s = set({ tier: 'practice', practiceScope: { courseId: COURSE_A, paperId: PAPER_X } });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW, excludePractice: true }).hasAccess).toBe(false);
  });

  it('grants every course for corporate', () => {
    const s = set({ tier: 'corporate', allAccess: true });
    expect(resolveAccess(s, COURSE_B, null, { now: NOW }).hasAccess).toBe(true);
  });

  it('does NOT grant all-access when the flag is false even if tier says all_access', () => {
    const s = set({ tier: 'all_access', allAccess: false });
    expect(resolveAccess(s, COURSE_A, null, { now: NOW }).hasAccess).toBe(false);
  });

  it('grants a course covered by an active whole-class pass (Class Pass)', () => {
    const s = set({ tier: 'level_pass', entitlements: [ent({ courseId: COURSE_A })] });
    const r = resolveAccess(s, COURSE_A, null, { now: NOW });
    expect(r.hasAccess).toBe(true);
    expect(r.reason).toMatch(/class pass/i);
  });

  it('denies a course the user has no entitlement for', () => {
    const s = set({ tier: 'level_pass', entitlements: [ent({ courseId: COURSE_A })] });
    const r = resolveAccess(s, COURSE_B, null, { now: NOW });
    expect(r.hasAccess).toBe(false);
    expect(r.reason).toMatch(/not included/i);
  });

  it('denies when the entitlement term has expired and no guarantee covers it', () => {
    const s = set({
      entitlements: [ent({ expiresAt: '2026-01-01T00:00:00.000Z' })],
    });
    const r = resolveAccess(s, COURSE_A, null, { now: NOW });
    expect(r.hasAccess).toBe(false);
    expect(r.reason).toMatch(/expired/i);
  });

  it('honors the pass guarantee past an expired term (access until you pass)', () => {
    const s = set({
      entitlements: [
        ent({ expiresAt: '2026-01-01T00:00:00.000Z', passGuaranteeUntil: '2026-12-31' }),
      ],
    });
    const r = resolveAccess(s, COURSE_A, null, { now: NOW });
    expect(r.hasAccess).toBe(true);
    expect(r.reason).toMatch(/guarantee/i);
  });

  it('treats the pass-guarantee date as inclusive through end of day', () => {
    const sameDay = Date.parse('2026-06-21T23:59:00.000Z');
    const s = set({
      entitlements: [ent({ active: false, passGuaranteeUntil: '2026-06-21' })],
    });
    expect(resolveAccess(s, COURSE_A, null, { now: sameDay }).hasAccess).toBe(true);
  });

  it('expires the guarantee the day after', () => {
    const nextDay = Date.parse('2026-06-23T00:00:00.000Z');
    const s = set({
      entitlements: [ent({ active: false, passGuaranteeUntil: '2026-06-21' })],
    });
    expect(resolveAccess(s, COURSE_A, null, { now: nextDay }).hasAccess).toBe(false);
  });

  it('denies an inactive entitlement with no guarantee', () => {
    const s = set({ entitlements: [ent({ active: false })] });
    expect(resolveAccess(s, COURSE_A, null, { now: NOW }).hasAccess).toBe(false);
  });

  it('the accessResolver contract instance uses the real clock and never throws', () => {
    const s = set({ tier: 'all_access', allAccess: true });
    expect(() => accessResolver(s, COURSE_A)).not.toThrow();
    expect(accessResolver(s, COURSE_A).hasAccess).toBe(true);
  });
});

describe('resolveAccess — per-paper scope (the Paper Pass guarantee)', () => {
  it('a Paper Pass grants ITS paper', () => {
    const s = set({ entitlements: [ent({ paperId: PAPER_X })] });
    const r = resolveAccess(s, COURSE_A, PAPER_X, { now: NOW });
    expect(r.hasAccess).toBe(true);
    expect(r.reason).toMatch(/paper pass/i);
  });

  it('a Paper Pass does NOT grant a different paper in the same class', () => {
    const s = set({ entitlements: [ent({ paperId: PAPER_X })] });
    const r = resolveAccess(s, COURSE_A, PAPER_Y, { now: NOW });
    expect(r.hasAccess).toBe(false);
    expect(r.reason).toMatch(/does not cover this paper/i);
  });

  it('a whole-class pass (paperId null) covers EVERY paper', () => {
    const s = set({ entitlements: [ent({ paperId: null })] });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW }).hasAccess).toBe(true);
    expect(resolveAccess(s, COURSE_A, PAPER_Y, { now: NOW }).hasAccess).toBe(true);
  });

  it('all-access covers every paper of every course', () => {
    const s = set({ tier: 'all_access', allAccess: true });
    expect(resolveAccess(s, COURSE_B, PAPER_Y, { now: NOW }).hasAccess).toBe(true);
  });

  it('owning two separate Paper Passes covers both papers but not a third', () => {
    const s = set({
      entitlements: [ent({ paperId: PAPER_X }), ent({ paperId: PAPER_Y })],
    });
    expect(resolveAccess(s, COURSE_A, PAPER_X, { now: NOW }).hasAccess).toBe(true);
    expect(resolveAccess(s, COURSE_A, PAPER_Y, { now: NOW }).hasAccess).toBe(true);
    const third = '66666666-6666-6666-6666-666666666666';
    expect(resolveAccess(s, COURSE_A, third, { now: NOW }).hasAccess).toBe(false);
  });

  it('"any access to the course?" (no paper) is true if any paper is owned', () => {
    const s = set({ entitlements: [ent({ paperId: PAPER_X })] });
    expect(resolveAccess(s, COURSE_A, null, { now: NOW }).hasAccess).toBe(true);
    expect(resolveAccess(s, COURSE_A, undefined, { now: NOW }).hasAccess).toBe(true);
  });
});

describe('hasAnyAccess', () => {
  it('is false for an empty free set', () => {
    expect(hasAnyAccess(set(), { now: NOW })).toBe(false);
  });
  it('is true with an active entitlement', () => {
    expect(hasAnyAccess(set({ entitlements: [ent()] }), { now: NOW })).toBe(true);
  });
  it('is true with a single Paper Pass', () => {
    expect(hasAnyAccess(set({ entitlements: [ent({ paperId: PAPER_X })] }), { now: NOW })).toBe(
      true,
    );
  });
  it('is true with all-access', () => {
    expect(hasAnyAccess(set({ tier: 'all_access', allAccess: true }), { now: NOW })).toBe(true);
  });
  it('is true for a Practice sub WITH a resolved paper scope', () => {
    const s = set({ tier: 'practice', practiceScope: { courseId: COURSE_A, paperId: PAPER_X } });
    expect(hasAnyAccess(s, { now: NOW })).toBe(true);
  });
  it('FAILS CLOSED for a Practice sub with a null scope (must not grant the whole bank)', () => {
    const s = set({ tier: 'practice', practiceScope: null });
    expect(hasAnyAccess(s, { now: NOW })).toBe(false);
  });
});
