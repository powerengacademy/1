import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SET_SIZE,
  MAX_SET_SIZE,
  MIN_SET_SIZE,
  clampSetSize,
  effectiveSetSize,
  masteryDrops,
  masteryMovement,
  resolveSessionConfig,
  setProgress,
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
