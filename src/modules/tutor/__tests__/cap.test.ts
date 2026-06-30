import { describe, it, expect } from 'vitest';
import { enforceTutorDailyCap, type CapIo, type TutorTier } from '../cap';

/**
 * The daily tutor cap is the one paid-cost gate in the product, so its headline
 * behavior is that it FAILS CLOSED: any unverifiable read/write must deny, never
 * grant an uncapped or unauthorized turn.
 */

/** Build a CapIo whose three legs default to a happy path, overridable per test. */
function io(overrides: Partial<CapIo> = {}): CapIo {
  return {
    readTier: async () => 'free',
    countUsedToday: async () => 0,
    recordTurn: async () => 'usage-1',
    ...overrides,
  };
}

const reject = () => Promise.reject(new Error('db down'));

describe('enforceTutorDailyCap', () => {
  it('allows a free learner under the cap and records the turn', async () => {
    let recorded = false;
    const out = await enforceTutorDailyCap(
      io({
        readTier: async () => 'free',
        countUsedToday: async () => 3,
        recordTurn: async () => {
          recorded = true;
          return 'usage-1';
        },
      }),
    );
    expect(out).toEqual({ allow: true, used: 3, cap: 10, usageRowId: 'usage-1' });
    expect(recorded).toBe(true);
  });

  it('uses the correct cap per tier (level_pass 60, corporate 600)', async () => {
    const lp = await enforceTutorDailyCap(io({ readTier: async () => 'level_pass', countUsedToday: async () => 59 }));
    expect(lp).toEqual({ allow: true, used: 59, cap: 60, usageRowId: 'usage-1' });
    const corp = await enforceTutorDailyCap(io({ readTier: async () => 'corporate', countUsedToday: async () => 0 }));
    expect(corp).toMatchObject({ allow: true, cap: 600 });
  });

  it('allows with a null usageRowId when metering is unconfigured (keyless dev)', async () => {
    const out = await enforceTutorDailyCap(io({ recordTurn: async () => null }));
    expect(out).toEqual({ allow: true, used: 0, cap: 10, usageRowId: null });
  });

  it('denies the Practice tier (cap 0) WITHOUT recording a turn', async () => {
    let recorded = false;
    const out = await enforceTutorDailyCap(
      io({
        readTier: async () => 'practice',
        recordTurn: async () => {
          recorded = true;
          return 'usage-1';
        },
      }),
    );
    expect(out).toEqual({ allow: false, reason: 'practice_excluded' });
    expect(recorded).toBe(false);
  });

  it('denies when the learner has reached their daily limit', async () => {
    const out = await enforceTutorDailyCap(io({ readTier: async () => 'free', countUsedToday: async () => 10 }));
    expect(out).toEqual({ allow: false, reason: 'limit_reached', used: 10, cap: 10 });
  });

  it('an unknown tier falls back to the free cap, not unlimited', async () => {
    const out = await enforceTutorDailyCap(
      io({ readTier: async () => 'mystery' as unknown as TutorTier, countUsedToday: async () => 10 }),
    );
    expect(out).toEqual({ allow: false, reason: 'limit_reached', used: 10, cap: 10 });
  });

  // --- The fail-closed contract (the regression this fix exists to prevent) ---

  it('FAILS CLOSED when the tier read errors (never defaults to a free/paid grant)', async () => {
    const out = await enforceTutorDailyCap(io({ readTier: reject }));
    expect(out).toEqual({ allow: false, reason: 'unverifiable' });
  });

  it('FAILS CLOSED when the usage count errors', async () => {
    const out = await enforceTutorDailyCap(io({ countUsedToday: reject }));
    expect(out).toEqual({ allow: false, reason: 'unverifiable' });
  });

  it('FAILS CLOSED when the turn cannot be recorded (no silent uncounted turn)', async () => {
    const out = await enforceTutorDailyCap(io({ recordTurn: reject }));
    expect(out).toEqual({ allow: false, reason: 'unverifiable' });
  });

  it('a Practice learner whose tier read fails is denied (cannot slip to free cap)', async () => {
    // Pre-fix bug: a failed subscription read defaulted tier to 'free' (cap 10),
    // handing a Practice (cap 0) user 10 free tutor turns. Now it fails closed.
    const out = await enforceTutorDailyCap(io({ readTier: reject }));
    expect(out).toEqual({ allow: false, reason: 'unverifiable' });
  });
});
