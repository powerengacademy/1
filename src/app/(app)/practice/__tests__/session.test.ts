import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SET_SIZE,
  MAX_DRILL_TOPICS,
  MAX_SET_SIZE,
  MIN_SET_SIZE,
  TOUCHED_POOL_SHARE,
  allocateBiasedCounts,
  clampSetSize,
  composeBiasedPool,
  drillTopicsHref,
  effectiveSetSize,
  isColdRead,
  masteryDrops,
  masteryMovement,
  parseTopicsParam,
  pickWorstObjectives,
  resolveSessionConfig,
  setFrameLine,
  setProgress,
  topicStanding,
} from '../session';

describe('resolveSessionConfig', () => {
  it('standalone visit → endless mode with the default set size', () => {
    expect(resolveSessionConfig({})).toEqual({ mode: 'endless', setSize: DEFAULT_SET_SIZE });
    expect(resolveSessionConfig({ scopedEntry: false })).toEqual({
      mode: 'endless',
      setSize: DEFAULT_SET_SIZE,
    });
  });

  it('scoped drill entry (?topic / ?focus=weak applied) → plan mode, default size', () => {
    expect(resolveSessionConfig({ scopedEntry: true })).toEqual({
      mode: 'plan',
      setSize: DEFAULT_SET_SIZE,
    });
  });

  it('?session=N → plan mode with the requested size, clamped', () => {
    expect(resolveSessionConfig({ sessionParam: '20' })).toEqual({ mode: 'plan', setSize: 20 });
    expect(resolveSessionConfig({ sessionParam: '999' })).toEqual({
      mode: 'plan',
      setSize: MAX_SET_SIZE,
    });
    expect(resolveSessionConfig({ sessionParam: '1' })).toEqual({
      mode: 'plan',
      setSize: MIN_SET_SIZE,
    });
  });

  it('a session param forces plan mode even without a scope', () => {
    expect(resolveSessionConfig({ sessionParam: '12', scopedEntry: false }).mode).toBe('plan');
  });

  it('garbage / non-positive session params fall back cleanly', () => {
    expect(resolveSessionConfig({ sessionParam: 'abc' })).toEqual({
      mode: 'endless',
      setSize: DEFAULT_SET_SIZE,
    });
    expect(resolveSessionConfig({ sessionParam: '0' })).toEqual({
      mode: 'endless',
      setSize: DEFAULT_SET_SIZE,
    });
    expect(resolveSessionConfig({ sessionParam: '-5', scopedEntry: true })).toEqual({
      mode: 'plan',
      setSize: DEFAULT_SET_SIZE,
    });
  });
});

describe('clampSetSize', () => {
  it('clamps into [MIN, MAX] and truncates fractions', () => {
    expect(clampSetSize(1)).toBe(MIN_SET_SIZE);
    expect(clampSetSize(12)).toBe(12);
    expect(clampSetSize(12.9)).toBe(12);
    expect(clampSetSize(500)).toBe(MAX_SET_SIZE);
  });
});

describe('effectiveSetSize', () => {
  it('never exceeds the served pool (a thin topic runs an honest short set)', () => {
    expect(effectiveSetSize(12, 8)).toBe(8);
    expect(effectiveSetSize(12, 40)).toBe(12);
  });
  it('never degenerates below 1', () => {
    expect(effectiveSetSize(12, 0)).toBeGreaterThanOrEqual(1);
    expect(effectiveSetSize(0, 0)).toBe(1);
  });
});

describe('setProgress (completion state)', () => {
  it('starts empty — no boundary before any answer', () => {
    expect(setProgress(0, 12)).toEqual({ inSet: 0, atBoundary: false, setsCompleted: 0 });
  });

  it('mid-set: counts within the current set', () => {
    expect(setProgress(7, 12)).toEqual({ inSet: 7, atBoundary: false, setsCompleted: 0 });
  });

  it('boundary: the moment a set fully answers, the checkpoint is due', () => {
    expect(setProgress(12, 12)).toEqual({ inSet: 12, atBoundary: true, setsCompleted: 1 });
    expect(setProgress(24, 12)).toEqual({ inSet: 12, atBoundary: true, setsCompleted: 2 });
  });

  it('continuing past a boundary starts a fresh set', () => {
    expect(setProgress(13, 12)).toEqual({ inSet: 1, atBoundary: false, setsCompleted: 1 });
  });

  it('degenerate sizes never divide by zero', () => {
    expect(setProgress(3, 0)).toEqual({ inSet: 1, atBoundary: true, setsCompleted: 3 });
  });
});

describe('masteryMovement', () => {
  it('null before any topic produced a mastery reading (no fabricated deltas)', () => {
    expect(masteryMovement({}, { t1: 40 })).toBeNull();
  });

  it('sums real movement across touched topics', () => {
    expect(masteryMovement({ t1: 25, t2: 60 }, { t1: 33, t2: 58 })).toBe(6); // +8 - 2
  });

  it('ignores topics whose current reading is missing', () => {
    expect(masteryMovement({ t1: 25, t2: 60 }, { t1: 30 })).toBe(5);
  });
});

describe('masteryDrops (re-teach signal)', () => {
  it('returns only the topics that moved DOWN, worst first', () => {
    expect(
      masteryDrops({ t1: 60, t2: 40, t3: 50 }, { t1: 36, t2: 45, t3: 42 }),
    ).toEqual([
      { topicId: 't1', delta: -24 },
      { topicId: 't3', delta: -8 },
    ]);
  });

  it('is empty when nothing dropped (positive sessions keep the stat treatment)', () => {
    expect(masteryDrops({ t1: 25 }, { t1: 33 })).toEqual([]);
    expect(masteryDrops({}, {})).toEqual([]);
  });

  it('ignores topics whose current reading is missing', () => {
    expect(masteryDrops({ t1: 60, t2: 60 }, { t2: 50 })).toEqual([{ topicId: 't2', delta: -10 }]);
  });
});

// ---------------------------------------------------------------------------
// Exam → practice handoff (drill my weakest from this sitting)
// ---------------------------------------------------------------------------

/** Breakdown fixture helper. */
function obj(topicId: string, correct: number, total: number) {
  return { topicId, title: topicId, total, correct, score: total > 0 ? correct / total : 0 };
}

describe('pickWorstObjectives (the drill picker)', () => {
  it('takes every below-65 objective worst-first, capped at 5', () => {
    const picked = pickWorstObjectives([
      obj('t-90', 9, 10),
      obj('t-10', 1, 10),
      obj('t-30', 3, 10),
      obj('t-50', 5, 10),
      obj('t-60', 6, 10),
      obj('t-40', 4, 10),
      obj('t-20', 2, 10),
    ]);
    // Six sit below 65% — capped at 5, worst mark leading.
    expect(picked.map((p) => p.topicId)).toEqual(['t-10', 't-20', 't-30', 't-40', 't-50']);
  });

  it('skips objectives with fewer than 2 sitting questions (noise, not diagnosis)', () => {
    const picked = pickWorstObjectives([
      obj('t-noise', 0, 1), // 0% but a single question — excluded
      obj('t-a', 1, 4),
      obj('t-b', 2, 4),
      obj('t-c', 3, 4),
    ]);
    expect(picked.map((p) => p.topicId)).toEqual(['t-a', 't-b', 't-c']);
  });

  it('all objectives above the line → still picks the lowest 3', () => {
    const picked = pickWorstObjectives([
      obj('t-100', 10, 10),
      obj('t-70', 7, 10),
      obj('t-80', 8, 10),
      obj('t-90', 9, 10),
    ]);
    expect(picked.map((p) => p.topicId)).toEqual(['t-70', 't-80', 't-90']);
  });

  it('one weak objective still tops up to 3 with the lowest passers', () => {
    const picked = pickWorstObjectives([
      obj('t-40', 4, 10),
      obj('t-95', 19, 20),
      obj('t-70', 7, 10),
      obj('t-85', 17, 20),
    ]);
    expect(picked.map((p) => p.topicId)).toEqual(['t-40', 't-70', 't-85']);
  });

  it('fewer eligible objectives than 3 → takes what exists; none → []', () => {
    expect(pickWorstObjectives([obj('t-a', 1, 2)]).map((p) => p.topicId)).toEqual(['t-a']);
    expect(pickWorstObjectives([])).toEqual([]);
    expect(pickWorstObjectives([obj('t-thin', 0, 1)])).toEqual([]);
  });

  it('ties break toward the larger sample (more evidence)', () => {
    const picked = pickWorstObjectives([
      obj('t-small', 1, 2), // 50% on 2 questions
      obj('t-big', 5, 10), // 50% on 10 questions — stronger evidence, first
      obj('t-mid', 3, 4),
    ]);
    expect(picked.map((p) => p.topicId)).toEqual(['t-big', 't-small', 't-mid']);
  });
});

describe('drillTopicsHref / parseTopicsParam (?topics= round trip)', () => {
  const valid = new Set(['t1', 't2', 't3', 't4', 't5', 't6']);

  it('builds the comma-separated deep link', () => {
    expect(drillTopicsHref(['t1', 't2', 't3'])).toBe('/practice?topics=t1,t2,t3');
  });

  it('round-trips through validation', () => {
    expect(parseTopicsParam('t1,t2,t3', valid)).toEqual(['t1', 't2', 't3']);
  });

  it('drops unknown ids, blanks, and duplicates — order preserved', () => {
    expect(parseTopicsParam('t2, nope ,,t2,t4', valid)).toEqual(['t2', 't4']);
  });

  it('caps at MAX_DRILL_TOPICS valid ids', () => {
    expect(parseTopicsParam('t1,t2,t3,t4,t5,t6', valid)).toHaveLength(MAX_DRILL_TOPICS);
  });

  it('garbage in → [] out', () => {
    expect(parseTopicsParam(undefined, valid)).toEqual([]);
    expect(parseTopicsParam('', valid)).toEqual([]);
    expect(parseTopicsParam('zzz,;DROP TABLE', valid)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Path-aware composition (standing, cold reads, the set frame)
// ---------------------------------------------------------------------------

describe('topicStanding / isColdRead', () => {
  it('no mastery row → cold; below 65 → weak; 65+ → solid', () => {
    const mastery = { warm: 65, shaky: 64, floor: 0 };
    expect(topicStanding('never-seen', mastery)).toBe('cold');
    expect(topicStanding('shaky', mastery)).toBe('weak');
    expect(topicStanding('floor', mastery)).toBe('weak');
    expect(topicStanding('warm', mastery)).toBe('solid');
    expect(isColdRead('never-seen', mastery)).toBe(true);
    expect(isColdRead('shaky', mastery)).toBe(false);
  });
});

describe('setFrameLine (the honest set-level frame)', () => {
  const titles = { mech: 'Mechanics', valves: 'Safety valves', hvac: 'HVAC basics' };

  it('names single-objective buckets and counts cold reads', () => {
    const pool = [
      ...Array.from({ length: 8 }, (_, i) => ({ topicId: 'mech', i })),
      ...Array.from({ length: 3 }, (_, i) => ({ topicId: 'valves', i })),
      { topicId: 'hvac' },
    ];
    expect(setFrameLine(pool, 12, { mech: 82, valves: 40 }, titles)).toBe(
      'This set: Mechanics ×8 · your weak Safety valves ×3 · 1 cold read',
    );
  });

  it('mixed buckets stay plain ("covered ground" / "your weak spots"), plural cold reads', () => {
    const pool = [
      { topicId: 'mech' },
      { topicId: 'valves' },
      { topicId: 'mech' },
      { topicId: 'hvac' },
      { topicId: 'hvac' },
    ];
    expect(setFrameLine(pool, 12, { mech: 90, valves: 70, hvac: undefined as never }, titles)).toBe(
      'This set: covered ground ×3 · 2 cold reads',
    );
  });

  it('a pool larger than one set says "draws from" — never claiming exact set counts', () => {
    const pool = Array.from({ length: 20 }, () => ({ topicId: 'mech' }));
    expect(setFrameLine(pool, 12, {}, titles)).toBe('This set draws from: 20 cold reads');
    expect(setFrameLine(pool.slice(0, 12), 12, {}, titles)).toBe('This set: 12 cold reads');
  });

  it('empty pool → null (nothing to frame)', () => {
    expect(setFrameLine([], 12, {}, titles)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Composition bias (unscoped ~70% touched / ~30% everything else)
// ---------------------------------------------------------------------------

describe('allocateBiasedCounts (pure, deterministic)', () => {
  it('everything fits → identity (no bias needed)', () => {
    expect(allocateBiasedCounts({ weak: 3, solid: 4, cold: 5 }, 60)).toEqual({
      weak: 3,
      solid: 4,
      cold: 5,
    });
  });

  it('targets ~70% touched (weak-weighted) / ~30% cold and sums exactly to max', () => {
    const alloc = allocateBiasedCounts({ weak: 40, solid: 40, cold: 40 }, 60);
    expect(alloc.weak + alloc.solid + alloc.cold).toBe(60);
    const touchedShare = (alloc.weak + alloc.solid) / 60;
    expect(touchedShare).toBeGreaterThanOrEqual(TOUCHED_POOL_SHARE - 0.05);
    expect(touchedShare).toBeLessThanOrEqual(TOUCHED_POOL_SHARE + 0.05);
    expect(alloc.weak).toBeGreaterThan(alloc.solid); // weighted toward weak bands
  });

  it('is deterministic — same inputs, same allocation', () => {
    const a = allocateBiasedCounts({ weak: 17, solid: 23, cold: 31 }, 24);
    const b = allocateBiasedCounts({ weak: 17, solid: 23, cold: 31 }, 24);
    expect(a).toEqual(b);
  });

  it('spills the cold share to touched when cold is thin', () => {
    const alloc = allocateBiasedCounts({ weak: 50, solid: 50, cold: 5 }, 60);
    expect(alloc).toEqual({ weak: 37, solid: 18, cold: 5 });
  });

  it('spills the touched share to cold when the learner has barely started', () => {
    const alloc = allocateBiasedCounts({ weak: 5, solid: 5, cold: 100 }, 60);
    expect(alloc).toEqual({ weak: 5, solid: 5, cold: 50 });
  });

  it('spills within touched when one band is thin', () => {
    const alloc = allocateBiasedCounts({ weak: 100, solid: 2, cold: 100 }, 60);
    expect(alloc.solid).toBe(2);
    expect(alloc.weak + alloc.solid).toBe(42); // touched share intact
    expect(alloc.cold).toBe(18);
  });
});

describe('composeBiasedPool', () => {
  const mkQ = (topicId: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `${topicId}-${i}`, topicId }));
  const mastery = { 'weak-a': 30, 'weak-b': 50, 'solid-a': 80 };
  const bank = [
    ...mkQ('weak-a', 20),
    ...mkQ('weak-b', 20),
    ...mkQ('solid-a', 40),
    ...mkQ('cold-a', 20),
    ...mkQ('cold-b', 20),
  ];

  it('proportions match the deterministic allocation regardless of the shuffle', () => {
    const expected = allocateBiasedCounts({ weak: 40, solid: 40, cold: 40 }, 60);
    for (let run = 0; run < 3; run++) {
      const pool = composeBiasedPool(bank, mastery, 60);
      expect(pool).toHaveLength(60);
      const counts = { weak: 0, solid: 0, cold: 0 };
      for (const q of pool) counts[topicStanding(q.topicId, mastery)]++;
      expect(counts).toEqual(expected);
      // No duplicates — every slot is a distinct bank question.
      expect(new Set(pool.map((q) => q.id)).size).toBe(60);
    }
  });

  it('a pool that already fits is returned whole (mirrors boundedPracticePool)', () => {
    const small = mkQ('weak-a', 5);
    expect(composeBiasedPool(small, mastery, 60)).toHaveLength(5);
  });

  it('no mastery rows → a plain bounded sample (everything is a cold read)', () => {
    const pool = composeBiasedPool(bank, {}, 60);
    expect(pool).toHaveLength(60);
    expect(pool.every((q) => isColdRead(q.topicId, {}))).toBe(true);
  });
});
