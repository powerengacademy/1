import { describe, expect, it } from 'vitest';
import { course } from '../content';
import { merge, newProgress, recordAnswer, type Progress } from '../model';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 15);
const qs = course.questions.slice(0, 6);
const answer = (p: Progress, i: number, at: number, correct = true): Progress =>
  recordAnswer(p, { questionId: qs[i]!.id, correct, ms: 9000, at, context: 'check' });

describe('merge (two devices)', () => {
  it('keeps every answer from both devices, once', () => {
    const base = { ...newProgress('u', T0), setupAt: T0 };
    const a = answer(answer(base, 0, T0 + 1000), 1, T0 + 2000);
    const b = answer(answer(base, 2, T0 + 1500), 1, T0 + 2000); // same answer as on A
    const m = merge(a, b);
    expect(m.attempts.map((x) => x.questionId).sort()).toEqual([qs[0]!.id, qs[1]!.id, qs[2]!.id].sort());
    expect(Object.keys(m.state.exposure)).toHaveLength(3);
    expect(merge(b, a).attempts).toHaveLength(3);
  });

  it('newer settings win and the earliest setup is kept', () => {
    const a = { ...newProgress('u', T0), setupAt: T0, settingsAt: T0 + 10, state: { ...newProgress('u', T0).state, dailyMinutes: 30 } };
    const b = { ...newProgress('u', T0), setupAt: T0 + 50, settingsAt: T0 + 99, state: { ...newProgress('u', T0).state, dailyMinutes: 90 } };
    const m = merge(a, b);
    expect(m.state.dailyMinutes).toBe(90);
    expect(m.setupAt).toBe(T0);
  });

  it('a reset on one device erases the other device’s older answers', () => {
    const stale = answer(answer({ ...newProgress('u', T0), setupAt: T0 }, 0, T0 + 1000, false), 1, T0 + 2000);
    const resetAt = T0 + DAY;
    const fresh: Progress = { ...newProgress('u', resetAt), resetAt };
    for (const m of [merge(stale, fresh), merge(fresh, stale)]) {
      expect(m.attempts).toHaveLength(0);
      expect(m.sessions).toHaveLength(0);
      expect(m.setupAt).toBeNull();
      expect(m.state.traps).toHaveLength(0);
      expect(m.resetAt).toBe(resetAt);
    }
    // answers made after the reset survive
    const after = answer(fresh, 3, resetAt + 1000);
    expect(merge(stale, after).attempts.map((x) => x.questionId)).toEqual([qs[3]!.id]);
  });

  it('no reset: nothing is written for resetAt', () => {
    const p = { ...newProgress('u', T0), setupAt: T0 };
    expect('resetAt' in merge(p, p)).toBe(false);
  });
});
