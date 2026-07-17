import { describe, expect, it, vi } from 'vitest';
import type { EnrollmentGrant, SubscriptionUpsert } from '../webhook-logic';

/**
 * Fulfillment must be LOUD on DB failure (audit CRITICAL): postgrest-js never
 * throws — even a network failure resolves to `{ error }` — so an unchecked
 * write would let the webhook route return 200, record the event id, and stop
 * Stripe's retries while the customer got nothing. These tests stub a
 * postgrest-style client whose configured calls resolve `{ error }` and assert
 * every fulfillment path throws (and that a failed existing-row READ throws
 * rather than falling through to insert).
 */

// fulfillment.ts imports the 'server-only' marker, which throws under jsdom.
vi.mock('server-only', () => ({}));

let adminStub: unknown;
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => adminStub,
}));

import {
  applyEnrollmentGrant,
  applyPracticeFocus,
  applyPracticePaperSwitch,
  applySubscriptionUpsert,
  revokeEnrollmentsByPayment,
  revokeSubscriptionByCustomer,
  syncAccessWindowToExamDate,
} from '../fulfillment';

const USER = '11111111-1111-1111-1111-111111111111';
const COURSE = '22222222-2222-2222-2222-222222222222';
const PAPER = '99999999-9999-9999-9999-999999999999';
const BOOM = { message: 'boom' };

type DbResult = { data?: unknown; error?: { message: string } | null };
type Resolved = { data: unknown; error: { message: string } | null };
interface Builder {
  eq: () => Builder;
  is: () => Builder;
  in: () => Builder;
  maybeSingle: () => Promise<Resolved>;
  then: <T>(onFulfilled: (v: Resolved) => T) => Promise<T>;
}

/**
 * Minimal postgrest-style stub: chainable filters, thenable builders (a bare
 * awaited update/insert), and .maybeSingle(). Results are keyed `table.op`;
 * unconfigured calls resolve `{ data: null, error: null }`. Returns the list
 * of `table.op` calls so tests can assert what did NOT run after a failure.
 */
function install(results: Record<string, DbResult>): string[] {
  const ops: string[] = [];
  const resolved = (key: string): Resolved => {
    const r = results[key] ?? {};
    return { data: r.data ?? null, error: r.error ?? null };
  };
  adminStub = {
    from(table: string) {
      const start = (op: string): Builder => {
        const key = `${table}.${op}`;
        ops.push(key);
        const builder: Builder = {
          eq: () => builder,
          is: () => builder,
          in: () => builder,
          maybeSingle: () => Promise.resolve(resolved(key)),
          then: (onFulfilled) => Promise.resolve(resolved(key)).then(onFulfilled),
        };
        return builder;
      };
      return {
        select: () => start('select'),
        update: () => start('update'),
        insert: () => start('insert'),
      };
    },
  };
  return ops;
}

function subUpsert(partial: Partial<SubscriptionUpsert> = {}): SubscriptionUpsert {
  return {
    userId: USER,
    tier: 'practice',
    status: 'active',
    stripeCustomerId: 'cus_123',
    stripeSubscriptionId: 'sub_123',
    priceId: 'price_abc',
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    courseId: COURSE,
    paperId: PAPER,
    ...partial,
  };
}

function grant(partial: Partial<EnrollmentGrant> = {}): EnrollmentGrant {
  return {
    userId: USER,
    courseId: COURSE,
    paperId: PAPER,
    source: 'level_pass',
    stripePaymentId: 'pi_test_123',
    ...partial,
  };
}

describe('applySubscriptionUpsert', () => {
  it('throws when the existing-row lookup fails — never treated as "no row"', async () => {
    const ops = install({ 'subscriptions.select': { error: BOOM } });
    await expect(applySubscriptionUpsert(subUpsert(), 100)).rejects.toThrow(
      'subscriptions lookup failed: boom',
    );
    // A failed read must NOT fall through to a duplicate insert (or an update).
    expect(ops).not.toContain('subscriptions.insert');
    expect(ops).not.toContain('subscriptions.update');
  });

  it('throws when the update write fails', async () => {
    install({
      'subscriptions.select': {
        data: { id: 'row1', tier: null, course_id: null, paper_id: null, last_event_at: null },
      },
      'subscriptions.update': { error: BOOM },
    });
    await expect(applySubscriptionUpsert(subUpsert(), 100)).rejects.toThrow(
      'subscriptions update failed: boom',
    );
  });

  it('throws when the insert write fails', async () => {
    install({ 'subscriptions.insert': { error: BOOM } });
    await expect(applySubscriptionUpsert(subUpsert(), 100)).rejects.toThrow(
      'subscriptions insert failed: boom',
    );
  });

  it('resolves when the writes succeed', async () => {
    const ops = install({});
    await expect(applySubscriptionUpsert(subUpsert(), 100)).resolves.toBeUndefined();
    expect(ops).toContain('subscriptions.insert');
  });

  it('still skips a stale event older than the row (monotonicity guard intact)', async () => {
    const ops = install({
      'subscriptions.select': {
        data: { id: 'row1', tier: null, course_id: null, paper_id: null, last_event_at: 200 },
      },
    });
    await expect(applySubscriptionUpsert(subUpsert(), 100)).resolves.toBeUndefined();
    expect(ops).not.toContain('subscriptions.update');
    expect(ops).not.toContain('subscriptions.insert');
  });
});

describe('applyEnrollmentGrant', () => {
  it('throws when the exam_date profile read fails (window would be mis-computed)', async () => {
    const ops = install({ 'profiles.select': { error: BOOM } });
    await expect(applyEnrollmentGrant(grant(), 100)).rejects.toThrow(
      'profiles exam_date lookup failed: boom',
    );
    expect(ops).not.toContain('enrollments.insert');
  });

  it('throws when the existing-enrollment lookup fails — never falls through to insert', async () => {
    const ops = install({ 'enrollments.select': { error: BOOM } });
    await expect(applyEnrollmentGrant(grant(), 100)).rejects.toThrow(
      'enrollments lookup failed: boom',
    );
    expect(ops).not.toContain('enrollments.insert');
    expect(ops).not.toContain('enrollments.update');
  });

  it('throws when the reactivation update fails', async () => {
    install({
      'enrollments.select': { data: { id: 'enr1', last_event_at: null } },
      'enrollments.update': { error: BOOM },
    });
    await expect(applyEnrollmentGrant(grant(), 100)).rejects.toThrow(
      'enrollments update failed: boom',
    );
  });

  it('throws when the grant insert fails', async () => {
    install({ 'enrollments.insert': { error: BOOM } });
    await expect(applyEnrollmentGrant(grant(), 100)).rejects.toThrow(
      'enrollments insert failed: boom',
    );
  });

  it('grants cleanly when the writes succeed', async () => {
    const ops = install({});
    await expect(applyEnrollmentGrant(grant(), 100)).resolves.toBeUndefined();
    expect(ops).toContain('enrollments.insert');
  });

  it('still skips a replayed event older than the row (monotonicity guard intact)', async () => {
    const ops = install({
      'enrollments.select': { data: { id: 'enr1', last_event_at: 200 } },
    });
    await expect(applyEnrollmentGrant(grant(), 100)).resolves.toBeUndefined();
    expect(ops).not.toContain('enrollments.update');
    expect(ops).not.toContain('enrollments.insert');
  });
});

describe('revokeEnrollmentsByPayment', () => {
  it('throws when the revoke update fails (refunded user must not keep access silently)', async () => {
    install({ 'enrollments.update': { error: BOOM } });
    await expect(revokeEnrollmentsByPayment('pi_test_123', 100)).rejects.toThrow(
      'enrollments revoke failed: boom',
    );
  });

  it('no-ops without a payment intent id', async () => {
    const ops = install({});
    await expect(revokeEnrollmentsByPayment('', 100)).resolves.toBeUndefined();
    expect(ops).toHaveLength(0);
  });
});

describe('revokeSubscriptionByCustomer', () => {
  it('throws when the revoke update fails', async () => {
    install({ 'subscriptions.update': { error: BOOM } });
    await expect(revokeSubscriptionByCustomer('cus_123', 100)).rejects.toThrow(
      'subscriptions revoke failed: boom',
    );
  });

  it('no-ops without a customer id', async () => {
    const ops = install({});
    await expect(revokeSubscriptionByCustomer('', 100)).resolves.toBeUndefined();
    expect(ops).toHaveLength(0);
  });
});

describe('applyPracticeFocus', () => {
  it('throws when the course lookup fails (target_class would be silently dropped)', async () => {
    const ops = install({ 'courses.select': { error: BOOM } });
    await expect(
      applyPracticeFocus({ userId: USER, courseId: COURSE, paperId: PAPER }),
    ).rejects.toThrow('courses lookup failed: boom');
    expect(ops).not.toContain('profiles.update');
  });

  it('throws when the profile focus update fails', async () => {
    install({
      'courses.select': { data: { class_level: '3rd' } },
      'profiles.update': { error: BOOM },
    });
    await expect(
      applyPracticeFocus({ userId: USER, courseId: COURSE, paperId: PAPER }),
    ).rejects.toThrow('profiles focus update failed: boom');
  });
});

describe('applyPracticePaperSwitch', () => {
  it('throws when the subscription re-binding fails, before touching the focus', async () => {
    const ops = install({ 'subscriptions.update': { error: BOOM } });
    await expect(
      applyPracticePaperSwitch({ userId: USER, courseId: COURSE, paperId: PAPER }),
    ).rejects.toThrow('practice paper-switch update failed: boom');
    expect(ops).not.toContain('profiles.update');
  });
});

describe('syncAccessWindowToExamDate', () => {
  it('throws when the enrollment window lookup fails', async () => {
    install({ 'enrollments.select': { error: BOOM } });
    await expect(syncAccessWindowToExamDate(USER, '2026-09-01')).rejects.toThrow(
      'enrollments window lookup failed: boom',
    );
  });

  it('throws when an expiry update fails', async () => {
    install({
      'enrollments.select': { data: [{ id: 'enr1', granted_at: '2026-01-01T00:00:00Z' }] },
      'enrollments.update': { error: BOOM },
    });
    await expect(syncAccessWindowToExamDate(USER, '2026-09-01')).rejects.toThrow(
      'enrollments expiry update failed: boom',
    );
  });
});
