import { describe, expect, it } from 'vitest';
import { DAY_MS, initStability, intervalFor, recallAt, retrievability, review } from '../fsrs';
import { inferGrade, isConfidentError } from '../grade';
import { applyAttempt, newLearner, sealReserve, unit } from '../learner';
import { apportion, buildMock } from '../mocks';
import { feasibility, planSession } from '../planner';
import { beatStatus, calibrate, grades, pCorrect, progressByChapter, projectMark } from '../progress';
import { reviewQueue } from '../review';
import { simulate, syntheticCourse } from '../sim';
import type { Attempt, Question } from '../types';

const T0 = Date.UTC(2027, 0, 4, 19);
const small = () => syntheticCourse({ pages: [6, 4, 5], seed: 3 });

describe('fsrs', () => {
  it('recall is 90% at one stability interval and decays', () => {
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 6);
    expect(retrievability(20, 10)).toBeLessThan(0.9);
    expect(intervalFor(10)).toBeCloseTo(10, 6);
  });
  it('a successful review on the due date grows stability; a lapse shrinks it', () => {
    const m = review(null, 3, T0);
    expect(m.s).toBeCloseTo(initStability(3));
    const due = T0 + intervalFor(m.s) * DAY_MS;
    expect(review(m, 3, due).s).toBeGreaterThan(m.s * 2);
    expect(review(m, 1, due).s).toBeLessThan(m.s);
  });
  it('easy grows more than hard', () => {
    const m = review(null, 3, T0);
    const due = T0 + 3 * DAY_MS;
    expect(review(m, 4, due).s).toBeGreaterThan(review(m, 2, due).s);
  });
});

describe('implicit grading (no confidence tap)', () => {
  const base = { expectedSeconds: 30, seenBefore: false };
  it('maps correctness and time to a grade', () => {
    expect(inferGrade({ ...base, correct: false, ms: 20_000 })).toBe(1);
    expect(inferGrade({ ...base, correct: true, ms: 70_000 })).toBe(2); // hesitant
    expect(inferGrade({ ...base, correct: true, ms: 25_000 })).toBe(3);
    expect(inferGrade({ ...base, correct: true, ms: 10_000 })).toBe(4); // fluent, first sight
    expect(inferGrade({ ...base, correct: true, ms: 10_000, seenBefore: true })).toBe(3); // recognised the item
    expect(inferGrade({ ...base, correct: true, ms: 600_000 })).toBe(3); // idle: no signal
  });
  it('flags fast wrong answers as confident errors', () => {
    expect(isConfidentError({ ...base, correct: false, ms: 8_000 })).toBe(true);
    expect(isConfidentError({ ...base, correct: false, ms: 40_000 })).toBe(false);
  });
});

describe('learner', () => {
  it('seals ~20% per beat, never a beat’s only question, stably per learner', () => {
    const c = small();
    const a = sealReserve(c, 'alice');
    expect(sealReserve(c, 'alice')).toEqual(a);
    expect(sealReserve(c, 'bob')).not.toEqual(a);
    const sealed = new Set(a);
    for (const b of c.beats) {
      const qs = c.questions.filter((q) => q.beatId === b.id);
      expect(qs.some((q) => !sealed.has(q.id))).toBe(true);
    }
  });
  it('unit() is roughly uniform on near-identical keys', () => {
    const xs = Array.from({ length: 4000 }, (_, i) => unit(`seed:ch3-b${i}`));
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean).toBeGreaterThan(0.47);
    expect(mean).toBeLessThan(0.53);
  });
  it('a fast miss becomes a confident trap due tomorrow; a right answer clears it', () => {
    const c = small();
    let st = newLearner(c, 'x', null, 30);
    const q = c.questions[0] as Question;
    const miss: Attempt = { questionId: q.id, correct: false, ms: 5_000, at: T0, context: 'check' };
    st = applyAttempt(st, q, miss);
    expect(st.traps).toHaveLength(1);
    expect(st.traps[0]?.confident).toBe(true);
    expect(st.traps[0]?.dueAt).toBe(T0 + DAY_MS);
    st = applyAttempt(st, q, { ...miss, correct: true, ms: 20_000, at: T0 + DAY_MS });
    expect(st.traps).toHaveLength(0);
  });
  it('mock misses do not create traps (the mock is a test, not practice)', () => {
    const c = small();
    const q = c.questions[0] as Question;
    const st = applyAttempt(newLearner(c, 'x', null, 30), q, { questionId: q.id, correct: false, ms: 5_000, at: T0, context: 'mock' });
    expect(st.traps).toHaveLength(0);
  });
});

describe('planner', () => {
  it('day one: teaches in book order, each Learn followed by its Check, within budget', () => {
    const c = small();
    const st = newLearner(c, 'x', T0 + 60 * DAY_MS, 20);
    const p = planSession(c, st, T0);
    expect(p.cards[0]?.type).toBe('learn');
    expect(p.newBeats).toBeGreaterThan(3);
    expect(p.seconds).toBeLessThanOrEqual(20 * 60);
    for (let i = 0; i < p.cards.length; i++) {
      if (p.cards[i]?.type === 'learn') {
        expect(p.cards[i + 1]?.type).toBe('check');
        expect(p.cards[i + 1]?.beatId).toBe(p.cards[i]?.beatId);
      }
    }
    const learnOrder = p.cards.filter((x) => x.type === 'learn').map((x) => c.beats.find((b) => b.id === x.beatId)?.order ?? -1);
    expect(learnOrder).toEqual([...learnOrder].sort((a, b) => a - b));
  });
  it('never serves a sealed (mock) question in a session', () => {
    const c = small();
    let st = newLearner(c, 'x', T0 + 40 * DAY_MS, 30);
    const sealed = new Set(st.sealed);
    for (let d = 0; d < 20; d++) {
      const at = T0 + d * DAY_MS;
      const p = planSession(c, st, at);
      for (const card of p.cards) {
        if (!card.questionId) continue;
        expect(sealed.has(card.questionId)).toBe(false);
        const q = c.questions.find((x) => x.id === card.questionId) as Question;
        st = applyAttempt(st, q, { questionId: q.id, correct: true, ms: 25_000, at, context: 'recall' });
      }
    }
  });
  it('enters exam mode in the final two weeks and suggests a mock', () => {
    const c = small();
    const st = newLearner(c, 'x', T0 + 10 * DAY_MS, 30);
    const p = planSession(c, st, T0);
    expect(p.mode).toBe('exam');
    expect(p.suggestMock).toBe(true);
    expect(planSession(c, st, T0, { lastMockAt: T0 - DAY_MS }).suggestMock).toBe(false);
  });
  it('behind pace: teaches core beats first; on pace: book order', () => {
    const c = syntheticCourse({ pages: [30, 30, 30], seed: 2 });
    const behind = planSession(c, newLearner(c, 'x', T0 + 30 * DAY_MS, 30), T0);
    const tiers = behind.cards.filter((x) => x.type === 'learn').map((x) => c.beats.find((b) => b.id === x.beatId)?.tier);
    expect(tiers.length).toBeGreaterThan(0);
    expect(tiers.every((t) => t === 'core')).toBe(true);
    const onPace = planSession(c, newLearner(c, 'x', T0 + 400 * DAY_MS, 60), T0);
    const first = onPace.cards.find((x) => x.type === 'learn');
    expect(first?.beatId).toBe([...c.beats].sort((a, b) => a.order - b.order)[0]?.id);
  });
  it('feasibility says plainly when the book cannot be finished in time', () => {
    const c = syntheticCourse();
    expect(feasibility(c, newLearner(c, 'x', T0 + 98 * DAY_MS, 30), T0).fits).toBe(false);
    expect(feasibility(c, newLearner(c, 'x', T0 + 365 * DAY_MS, 120), T0).fits).toBe(true);
  });
});

describe('mocks', () => {
  it('apportions marks exactly', () => {
    const a = apportion({ x: 0.5, y: 0.3, z: 0.2 }, 100);
    expect(a).toEqual({ x: 50, y: 30, z: 20 });
    expect(Object.values(apportion({ x: 1, y: 1, z: 1 }, 100)).reduce((s, v) => s + v, 0)).toBe(100);
  });
  it('builds a 100-question paper weighted by chapter, all cold, no repeats across mocks', () => {
    const c = syntheticCourse({ pages: [20, 10, 10], seed: 5 });
    const st = newLearner(c, 'x', null, 30);
    const m1 = buildMock(c, st, { learnerKey: 'x', number: 1 });
    expect(m1.questionIds).toHaveLength(100);
    expect(new Set(m1.questionIds).size).toBe(100);
    expect(m1.byChapter.ch1).toBe(50);
    expect(m1.cold).toBe(100);
    const m2 = buildMock(c, st, { learnerKey: 'x', number: 2, usedInMocks: m1.questionIds });
    const overlap = m2.questionIds.filter((id) => m1.questionIds.includes(id)).length;
    expect(overlap).toBe(0);
  });
});

describe('progress, grades, review', () => {
  it('starts all grey (new), never red', () => {
    const c = small();
    const st = newLearner(c, 'x', null, 30);
    const prog = progressByChapter(c, st, T0);
    for (const ch of prog) {
      expect(ch.beats.new).toBe(c.beats.filter((b) => b.chapterId === ch.chapterId).length);
      expect(ch.beats.shaky).toBe(0);
    }
    expect(projectMark(c, st, T0).mark).toBeCloseTo(25, 5); // pure guessing on 4 options
    expect(pCorrect(1)).toBeCloseTo(0.95);
  });
  it('a well-reviewed beat becomes durable', () => {
    const c = small();
    const b = c.beats[0]!;
    const qs = c.questions.filter((q) => q.beatId === b.id);
    let st = newLearner(c, 'x', null, 30);
    let at = T0;
    for (let i = 0; i < 6; i++) {
      if (i) at += Math.max(1, intervalFor(st.memory[b.id]!.s)) * DAY_MS;
      const q = qs[i % qs.length]!;
      st = applyAttempt(st, q, { questionId: q.id, correct: true, ms: 20_000, at, context: 'recall' });
    }
    // Right after the last review: still ≥90% three weeks out → durable.
    expect(beatStatus(st, b.id, at)).toBe('durable');
    expect(recallAt(st.memory[b.id], at)).toBeGreaterThan(0.85);
  });
  it('grades: mock scores and per-chapter cold accuracy', () => {
    const c = small();
    const qs = c.questions.filter((q) => c.beats.find((b) => b.id === q.beatId)?.chapterId === 'ch1').slice(0, 6);
    const practice = qs.map((q, i) => ({ questionId: q.id, correct: i < 4, cold: true, at: T0 }));
    const g = grades(c, practice, [{ id: 'm1', at: T0, answers: practice }], T0);
    expect(g.mocks[0]?.score).toBeCloseTo((100 * 4) / 6);
    expect(g.mocks[0]?.passed).toBe(true);
    expect(g.chapters[0]?.coldAccuracy).toBeCloseTo((100 * 4) / 6);
    expect(g.chapters[1]?.coldAccuracy).toBeNull();
  });
  it('review queue for a chapter puts misses first and never sealed questions', () => {
    const c = small();
    let st = newLearner(c, 'x', null, 30);
    const q = c.questions.find((x) => !st.sealed.includes(x.id) && c.beats.find((b) => b.id === x.beatId)?.chapterId === 'ch2')!;
    st = applyAttempt(st, q, { questionId: q.id, correct: false, ms: 20_000, at: T0, context: 'check' });
    const rq = reviewQueue(c, st, { chapterId: 'ch2' }, T0 + DAY_MS);
    expect(rq[0]?.questionId).toBe(q.id);
    expect(rq[0]?.why).toBe('missed');
    expect(rq.some((x) => st.sealed.includes(x.questionId))).toBe(false);
  });
  it('calibration shrinks toward mock evidence', () => {
    expect(calibrate(60, [])).toBe(60);
    expect(calibrate(60, [{ projected: 60, actual: 70 }])).toBeCloseTo(65);
  });
});

describe('simulation (end to end)', () => {
  it('a learner with ample time finishes the book and mocks track true knowledge', () => {
    const c = syntheticCourse({ pages: [8, 6, 6], seed: 9 });
    const r = simulate(c, { name: 't', ability: 1, minutes: 30, days: 60, adherence: 0.9, prior: 0, seed: 4 });
    expect(r.coverage).toBe(100);
    expect(r.trueMark).toBeGreaterThan(85);
    const lastMock = r.mockScores.at(-1) ?? 0;
    expect(Math.abs(lastMock - r.trueMark)).toBeLessThan(10);
    expect(r.avgMinutes).toBeLessThan(30 * 1.25);
  });
});
