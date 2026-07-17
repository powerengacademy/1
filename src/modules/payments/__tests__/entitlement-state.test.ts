import { describe, it, expect, vi, beforeEach } from 'vitest';
import { makeFakeDb } from '../../practice/__tests__/fake-supabase';
import { loadEntitlementSet, loadEntitlementState } from '../data';
import { reportServerError } from '@/lib/monitoring/report';

/**
 * The entitlement unknown-state contract (audit): "the query FAILED" must be
 * distinguishable from "no rows". A read failure is 'unknown' (reported), NOT
 * the free tier — so a transient blip can never 402 a paying learner mid-exam.
 * The tolerant loadEntitlementSet wrapper still degrades to free for display
 * surfaces only.
 */

const h = vi.hoisted(() => ({
  client: null as unknown,
  user: { id: 'u1' } as { id: string } | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => h.client,
  getCachedUser: async () => h.user,
}));
vi.mock('@/lib/monitoring/report', () => ({ reportServerError: vi.fn() }));

const SUB_ROW = {
  tier: 'all_access',
  status: 'active',
  current_period_end: null,
};
const ENROLL_ROW = {
  course_id: 'c1',
  paper_id: null,
  source: 'level_pass',
  active: true,
  expires_at: null,
  pass_guarantee_until: null,
};

beforeEach(() => {
  h.user = { id: 'u1' };
  h.client = makeFakeDb().client;
  vi.mocked(reportServerError).mockClear();
});

describe('loadEntitlementState', () => {
  it('signed-out is a GENUINE free set (ok, not unknown)', async () => {
    h.user = null;
    const state = await loadEntitlementState();
    expect(state.status).toBe('ok');
    if (state.status === 'ok') expect(state.set.tier).toBe('free');
  });

  it('genuinely empty rows resolve ok + free (the empty DB renders)', async () => {
    const state = await loadEntitlementState();
    expect(state).toMatchObject({ status: 'ok' });
    if (state.status === 'ok') {
      expect(state.set.tier).toBe('free');
      expect(state.set.entitlements).toHaveLength(0);
    }
  });

  it('builds the real set from subscription + enrollment rows', async () => {
    h.client = makeFakeDb({
      list: (table) =>
        table === 'subscriptions'
          ? { data: [SUB_ROW], error: null }
          : { data: [ENROLL_ROW], error: null },
    }).client;
    const state = await loadEntitlementState();
    expect(state.status).toBe('ok');
    if (state.status === 'ok') {
      expect(state.set.tier).toBe('all_access');
      expect(state.set.allAccess).toBe(true);
      expect(state.set.entitlements).toHaveLength(1);
    }
  });

  it('a failed subscriptions read is UNKNOWN (reported) — never silently free', async () => {
    h.client = makeFakeDb({
      list: (table) =>
        table === 'subscriptions'
          ? { data: null, error: { message: 'network down' } }
          : { data: [ENROLL_ROW], error: null },
    }).client;
    const state = await loadEntitlementState();
    expect(state).toEqual({ status: 'unknown', userId: 'u1' });
    expect(reportServerError).toHaveBeenCalledTimes(1);
  });

  it('a failed enrollments read is UNKNOWN too', async () => {
    h.client = makeFakeDb({
      list: (table) =>
        table === 'enrollments'
          ? { data: null, error: { message: 'timeout' } }
          : { data: [SUB_ROW], error: null },
    }).client;
    const state = await loadEntitlementState();
    expect(state).toEqual({ status: 'unknown', userId: 'u1' });
  });
});

describe('loadEntitlementSet (tolerant display wrapper)', () => {
  it('degrades unknown to the free set for display surfaces', async () => {
    h.client = makeFakeDb({
      list: () => ({ data: null, error: { message: 'down' } }),
    }).client;
    const set = await loadEntitlementSet();
    expect(set.tier).toBe('free');
    expect(set.userId).toBe('u1');
  });

  it('returns the real set when the read succeeds', async () => {
    h.client = makeFakeDb({
      list: (table) =>
        table === 'subscriptions' ? { data: [SUB_ROW], error: null } : { data: [], error: null },
    }).client;
    const set = await loadEntitlementSet();
    expect(set.tier).toBe('all_access');
  });
});
