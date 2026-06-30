import { describe, expect, it } from 'vitest';
import { buildEntitlementSet, emptyEntitlementSet } from '../entitlements';
import { hasAnyAccess, resolveAccess } from '../access-resolver';

/**
 * Paywall decision regression: a free account is blocked from paid features;
 * an All-Access subscriber and a per-course Level Pass holder are allowed (the
 * latter only for their own course).
 */
describe('paywall access decisions', () => {
  it('blocks a free account', () => {
    const free = emptyEntitlementSet('u');
    expect(hasAnyAccess(free)).toBe(false);
    expect(resolveAccess(free, 'course-1').hasAccess).toBe(false);
  });

  it('allows an All-Access subscriber everywhere', () => {
    const set = buildEntitlementSet({
      userId: 'u',
      subscriptions: [{ tier: 'all_access', status: 'active', current_period_end: null }],
      enrollments: [],
    });
    expect(hasAnyAccess(set)).toBe(true);
    expect(resolveAccess(set, 'course-1').hasAccess).toBe(true);
    expect(resolveAccess(set, 'course-2').hasAccess).toBe(true);
  });

  it('allows a Class Pass holder only for their own course', () => {
    const set = buildEntitlementSet({
      userId: 'u',
      subscriptions: [],
      enrollments: [
        {
          course_id: 'course-1',
          paper_id: null,
          source: 'level_pass',
          active: true,
          expires_at: null,
          pass_guarantee_until: null,
        },
      ],
    });
    expect(resolveAccess(set, 'course-1').hasAccess).toBe(true);
    expect(resolveAccess(set, 'course-2').hasAccess).toBe(false);
    expect(hasAnyAccess(set)).toBe(true);
  });

  it('a Paper Pass unlocks only its own paper, not the rest of the class', () => {
    const set = buildEntitlementSet({
      userId: 'u',
      subscriptions: [],
      enrollments: [
        {
          course_id: 'course-1',
          paper_id: 'paper-3a1',
          source: 'level_pass',
          active: true,
          expires_at: null,
          pass_guarantee_until: null,
        },
      ],
    });
    // Owns 3A1 only.
    expect(resolveAccess(set, 'course-1', 'paper-3a1').hasAccess).toBe(true);
    expect(resolveAccess(set, 'course-1', 'paper-3a2').hasAccess).toBe(false);
    // Has "some" access to the course, but not the whole class.
    expect(hasAnyAccess(set)).toBe(true);
  });
});
