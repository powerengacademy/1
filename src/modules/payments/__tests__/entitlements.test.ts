import { describe, expect, it } from 'vitest';
import {
  buildEntitlementSet,
  effectiveTier,
  emptyEntitlementSet,
  subscriptionIsEntitling,
  type SubscriptionRow,
  type EnrollmentRow,
} from '../entitlements';

const USER = '11111111-1111-1111-1111-111111111111';

function sub(partial: Partial<SubscriptionRow>): SubscriptionRow {
  return { tier: 'all_access', status: 'active', current_period_end: null, ...partial };
}

describe('subscriptionIsEntitling', () => {
  it.each(['trialing', 'active', 'past_due'] as const)('entitles on %s', (status) => {
    expect(subscriptionIsEntitling(sub({ status }))).toBe(true);
  });
  it.each(['canceled', 'incomplete', 'unpaid', 'paused', 'incomplete_expired'] as const)(
    'does not entitle on %s',
    (status) => {
      expect(subscriptionIsEntitling(sub({ status }))).toBe(false);
    },
  );
});

describe('effectiveTier', () => {
  it('defaults to free with no subscriptions', () => {
    expect(effectiveTier([])).toBe('free');
  });
  it('picks the highest currently-entitling tier', () => {
    expect(
      effectiveTier([
        sub({ tier: 'level_pass', status: 'active' }),
        sub({ tier: 'all_access', status: 'active' }),
      ]),
    ).toBe('all_access');
  });
  it('ignores canceled higher tiers', () => {
    expect(
      effectiveTier([
        sub({ tier: 'all_access', status: 'canceled' }),
        sub({ tier: 'level_pass', status: 'active' }),
      ]),
    ).toBe('level_pass');
  });
  it('ranks corporate above all_access', () => {
    expect(
      effectiveTier([
        sub({ tier: 'all_access', status: 'active' }),
        sub({ tier: 'corporate', status: 'active' }),
      ]),
    ).toBe('corporate');
  });
});

describe('buildEntitlementSet', () => {
  it('sets allAccess for all_access tier', () => {
    const s = buildEntitlementSet({
      userId: USER,
      subscriptions: [sub({ tier: 'all_access', status: 'active' })],
      enrollments: [],
    });
    expect(s.tier).toBe('all_access');
    expect(s.allAccess).toBe(true);
  });

  it('maps enrollment rows to camelCase entitlements (incl. paper scope)', () => {
    const rows: EnrollmentRow[] = [
      {
        course_id: 'c1',
        paper_id: null,
        source: 'level_pass',
        active: true,
        expires_at: '2026-09-01T00:00:00.000Z',
        pass_guarantee_until: '2026-12-31',
      },
      {
        course_id: 'c1',
        paper_id: 'paper-3a1',
        source: 'level_pass',
        active: true,
        expires_at: null,
        pass_guarantee_until: null,
      },
    ];
    const s = buildEntitlementSet({ userId: USER, subscriptions: [], enrollments: rows });
    expect(s.tier).toBe('free');
    expect(s.allAccess).toBe(false);
    expect(s.entitlements[0]).toEqual({
      courseId: 'c1',
      paperId: null,
      source: 'level_pass',
      active: true,
      expiresAt: '2026-09-01T00:00:00.000Z',
      passGuaranteeUntil: '2026-12-31',
    });
    // The second row carries its paper scope through to the entitlement.
    expect(s.entitlements[1]!.paperId).toBe('paper-3a1');
  });
});

describe('emptyEntitlementSet', () => {
  it('is a zero-access free set', () => {
    const s = emptyEntitlementSet(USER);
    expect(s).toEqual({
      userId: USER,
      tier: 'free',
      allAccess: false,
      entitlements: [],
      practiceScope: null,
    });
  });
});
