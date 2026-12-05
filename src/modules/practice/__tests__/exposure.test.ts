import { describe, expect, it } from 'vitest';
import {
  EXPOSURE_RULES,
  buildExposureMap,
  freshRemaining,
  freshnessTier,
  inMockReserve,
  isColdRead,
  masteryEvidenceWeight,
  mockPriority,
  orderByPriority,
  practiceCandidates,
  reserveApplies,
  unitHash,
} from '../exposure';
import {
  hasPositionDependentOptions,
  optionDisplayOrder,
  servingOptionOrder,
} from '@/lib/option-order';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 5);

/** Deterministic RNG for reproducible shuffles. */
function seeded(seed = 1): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const qs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `q${String(i).padStart(4, '0')}` }));

describe('buildExposureMap', () => {
  it('counts sightings, keeps the latest outcome, and remembers any mock appearance', () => {
    const map = buildExposureMap([
      { questionId: 'a', atMs: NOW - 10 * DAY, correct: false, mock: true },
      { questionId: 'a', atMs: NOW - 1 * DAY, correct: true, mock: false },
      { questionId: 'b', atMs: NOW - 2 * DAY, correct: null, mock: false },
    ]);
    expect(map.get('a')).toEqual({ seen: 2, lastSeenMs: NOW - DAY, lastCorrect: true, inMock: true });
    expect(map.get('b')?.seen).toBe(1);
  });

  it('is order-independent for the latest sighting', () => {
    const map = buildExposureMap([
      { questionId: 'a', atMs: NOW - 1 * DAY, correct: true, mock: false },
      { questionId: 'a', atMs: NOW - 10 * DAY, correct: false, mock: false },
    ]);
    expect(map.get('a')?.lastCorrect).toBe(true);
  });
});

describe('freshness + cold reads', () => {
  const entry = (daysAgo: number) => ({ seen: 1, lastSeenMs: NOW - daysAgo * DAY, lastCorrect: true, inMock: false });

  it('tiers: never seen → faded → stale → recent', () => {
    expect(freshnessTier(undefined, NOW)).toBe(0);
    expect(freshnessTier(entry(EXPOSURE_RULES.FADED_DAYS + 1), NOW)).toBe(1);
    expect(freshnessTier(entry(10), NOW)).toBe(2);
    expect(freshnessTier(entry(1), NOW)).toBe(3);
  });

  it('only never-seen and faded answers are cold reads', () => {
    expect(isColdRead(undefined, NOW)).toBe(true);
    expect(isColdRead(entry(45), NOW)).toBe(true);
    expect(isColdRead(entry(10), NOW)).toBe(false);
  });

  it('a recent correct answer is weak evidence; a miss is always full evidence', () => {
    expect(masteryEvidenceWeight(entry(1), true, NOW)).toBe(EXPOSURE_RULES.WARM_CORRECT_WEIGHT);
    expect(masteryEvidenceWeight(entry(1), false, NOW)).toBe(1);
    expect(masteryEvidenceWeight(undefined, true, NOW)).toBe(1);
  });
});

describe('mock reserve', () => {
  it('is stable per (learner, question) and close to the target fraction', () => {
    const ids = qs(4000).map((q) => q.id);
    const inA = ids.filter((id) => inMockReserve('user-a', id));
    expect(inA).toEqual(ids.filter((id) => inMockReserve('user-a', id)));
    expect(inA.length / ids.length).toBeGreaterThan(0.17);
    expect(inA.length / ids.length).toBeLessThan(0.23);
  });

  it('differs between learners, so the whole bank gets used', () => {
    const ids = qs(2000).map((q) => q.id);
    const a = new Set(ids.filter((id) => inMockReserve('user-a', id)));
    const b = ids.filter((id) => inMockReserve('user-b', id));
    const overlap = b.filter((id) => a.has(id)).length;
    expect(overlap / b.length).toBeLessThan(0.4);
  });

  it('only applies to banks big enough to spare it', () => {
    expect(reserveApplies(EXPOSURE_RULES.MIN_BANK_FOR_RESERVE - 1)).toBe(false);
    expect(reserveApplies(EXPOSURE_RULES.MIN_BANK_FOR_RESERVE)).toBe(true);
    expect(unitHash('x')).toBeGreaterThanOrEqual(0);
    expect(unitHash('x')).toBeLessThan(1);
  });
});

describe('practiceCandidates', () => {
  it('excludes the learner reserve from practice on a big bank', () => {
    const bank = qs(500);
    const out = practiceCandidates(bank, { userId: 'u1', exposure: new Map(), nowMs: NOW, need: 60, rng: seeded() });
    expect(out.some((q) => inMockReserve('u1', q.id))).toBe(false);
  });

  it('keeps the reserve on a small bank', () => {
    const bank = qs(100);
    const out = practiceCandidates(bank, { userId: 'u1', exposure: new Map(), nowMs: NOW, need: 60, rng: seeded() });
    expect(out.length).toBe(100);
  });

  it('serves never-seen questions before anything seen, and recent ones only as a last resort', () => {
    const bank = qs(80);
    const exposure = buildExposureMap([
      ...bank.slice(0, 40).map((q) => ({ questionId: q.id, atMs: NOW - DAY, correct: true, mock: false })),
    ]);
    const out = practiceCandidates(bank, { userId: null, exposure, nowMs: NOW, need: 30, rng: seeded() });
    expect(out).toHaveLength(40);
    expect(out.every((q) => !exposure.has(q.id))).toBe(true);
  });

  it('falls back to seen questions when the fresh supply runs out, oldest first', () => {
    const bank = qs(20);
    const exposure = buildExposureMap(
      bank.map((q, i) => ({ questionId: q.id, atMs: NOW - (i + 4) * DAY, correct: true, mock: false })),
    );
    const out = practiceCandidates(bank, { userId: null, exposure, nowMs: NOW, need: 10, rng: seeded() });
    expect(out.length).toBeGreaterThanOrEqual(10);
    const ages = out.map((q) => exposure.get(q.id)!.lastSeenMs);
    expect(ages[0]).toBeLessThanOrEqual(ages[ages.length - 1]!);
  });

  it('is different on every visit (not a fixed order)', () => {
    const bank = qs(200);
    const a = practiceCandidates(bank, { userId: null, exposure: new Map(), nowMs: NOW, need: 60, rng: seeded(1) });
    const b = practiceCandidates(bank, { userId: null, exposure: new Map(), nowMs: NOW, need: 60, rng: seeded(2) });
    expect(a.map((q) => q.id)).not.toEqual(b.map((q) => q.id));
  });
});

describe('mockPriority', () => {
  it('prefers reserve-never-seen, then never-seen, then never-in-a-mock, then old mock items', () => {
    const exposure = buildExposureMap([
      { questionId: 'practiced', atMs: NOW - 5 * DAY, correct: true, mock: false },
      { questionId: 'oldmock', atMs: NOW - 60 * DAY, correct: true, mock: true },
      { questionId: 'newmock', atMs: NOW - 2 * DAY, correct: true, mock: true },
    ]);
    const reserved = qs(400).map((q) => q.id).find((id) => inMockReserve('u1', id))!;
    const notReserved = qs(400).map((q) => q.id).find((id) => !inMockReserve('u1', id))!;
    const p = (id: string) => mockPriority('u1', id, exposure, NOW);
    expect(p(reserved)).toBeLessThan(p(notReserved));
    expect(p(notReserved)).toBeLessThan(p('practiced'));
    expect(p('practiced')).toBeLessThan(p('oldmock'));
    expect(p('oldmock')).toBeLessThan(p('newmock'));
  });

  it('orderByPriority puts preferred items first and shuffles within a priority', () => {
    const items = qs(50);
    const ordered = orderByPriority(items, (q) => (Number(q.id.slice(1)) < 10 ? 0 : 1), seeded(3));
    expect(ordered.slice(0, 10).every((q) => Number(q.id.slice(1)) < 10)).toBe(true);
    expect(ordered.slice(0, 10).map((q) => q.id)).not.toEqual(items.slice(0, 10).map((q) => q.id));
  });

  it('freshRemaining counts never-seen ids', () => {
    expect(freshRemaining(['a', 'b', 'c'], buildExposureMap([{ questionId: 'b', atMs: NOW, correct: true, mock: false }]))).toBe(2);
  });
});

describe('answer option order', () => {
  it('pins questions whose options refer to other options', () => {
    expect(hasPositionDependentOptions(['Steam', 'Water', 'All of the above'])).toBe(true);
    expect(hasPositionDependentOptions(['x', 'y', 'Both a and b'])).toBe(true);
    expect(hasPositionDependentOptions(['x', 'y', 'none of these'])).toBe(true);
    expect(hasPositionDependentOptions(['a and b', 'c', 'd'])).toBe(true);
    expect(hasPositionDependentOptions(['1, 2, 3', '2, 3, 4', '1, 2, 3, 4'])).toBe(false);
    expect(hasPositionDependentOptions(['E and F type valves', 'Gate', 'Globe'])).toBe(false);
    expect(optionDisplayOrder('seed', 4, 0, ['p', 'q', 'r', 'All of the above'])).toEqual([0, 1, 2, 3]);
  });

  it('changes order across servings of the same question but is stable within one', () => {
    const q = { id: 'q1', options: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'] };
    const orders = new Set(Array.from({ length: 12 }, (_, i) => servingOptionOrder(q, `visit-${i}`).join(',')));
    expect(orders.size).toBeGreaterThan(4);
    expect(servingOptionOrder(q, 'visit-1')).toEqual(servingOptionOrder(q, 'visit-1'));
    expect([...servingOptionOrder(q, 'visit-1')].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});
