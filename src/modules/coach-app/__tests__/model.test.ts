import { describe, expect, it } from 'vitest';
import { course } from '../content';
import { CORE_SHARE, PASS_LINE_SHARE, merge, newProgress, newToYou, questionById, recordAnswer, retention, type Exam, type Progress } from '../model';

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

describe('retention (the Grades chart)', () => {
  it('puts the pass line at 1.5x the points a 65% rests on', () => {
    // 0.95r + 0.25(1 - r) = 0.65
    expect(0.95 * CORE_SHARE + 0.25 * (1 - CORE_SHARE)).toBeCloseTo(0.65, 10);
    expect(PASS_LINE_SHARE).toBeCloseTo(1.5 * CORE_SHARE, 10);
    const r = retention(newProgress('u', T0), T0);
    expect(r.series).toHaveLength(0);
    expect(r.line).toBe(Math.ceil(PASS_LINE_SHARE * r.total));
    expect(r.line).toBeLessThanOrEqual(r.total);
  });

  it('reads one point per day; a merely-right answer needs a spaced recall to count, and points fade', () => {
    const slow = (p: Progress, i: number, at: number): Progress =>
      recordAnswer(p, { questionId: qs[i]!.id, correct: true, ms: 1000 * (questionById(qs[i]!.id)!.expectedSeconds), at, context: 'check' });
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    p = slow(p, 0, T0);
    const once = retention(p, T0 + 1000);
    expect(once.series).toHaveLength(1);
    expect(once.series[0]!.points).toBe(0); // right once at a normal pace: not yet retained a week out
    p = slow(p, 0, T0 + 3 * DAY); // a spaced recall
    const r = retention(p, T0 + 60 * DAY);
    expect(r.series.length).toBeGreaterThanOrEqual(60);
    expect(r.series.length).toBeLessThanOrEqual(62);
    expect(Math.max(...r.series.map((x) => x.points))).toBeGreaterThan(0);
    expect(r.series.at(-1)!.points).toBe(0); // two months unreviewed: faded
    expect(r.series.at(-1)!.at).toBe(T0 + 60 * DAY);
    for (let i = 1; i < r.series.length; i++) expect(r.series[i]!.at).toBeGreaterThan(r.series[i - 1]!.at);
  });
});

describe('newToYou', () => {
  it('counts exam questions never answered before the exam started', () => {
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    p = answer(p, 0, T0);
    const e: Exam = { id: 'e1', number: 1, chapterIds: [], questionIds: [qs[0]!.id, qs[1]!.id, qs[2]!.id], startedAt: T0 + DAY, endsAt: T0 + DAY + 1, answers: {}, flagged: [], finishedAt: null, score: null };
    expect(newToYou(p, e)).toBe(2);
    const later = answer(p, 1, T0 + 2 * DAY); // answered after the exam started: still new at the time
    expect(newToYou(later, e)).toBe(2);
  });
});
