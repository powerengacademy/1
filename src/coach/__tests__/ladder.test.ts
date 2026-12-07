import { describe, expect, it } from 'vitest';
import { DAY_MS } from '../fsrs';
import { PACE_PRIOR, STEPS, climb, isHesitant, updatePace, utcDay } from '../ladder';
import { applyAttempt, newLearner } from '../learner';
import { planSession } from '../planner';
import { beatStatus } from '../progress';
import { syntheticCourse } from '../sim';
import type { Attempt, LearnerState, Question } from '../types';

const T0 = Date.UTC(2027, 0, 4, 15); // a Monday afternoon (UTC days in these tests)
const c = syntheticCourse({ pages: [6, 4, 5], seed: 3 });
const beat = c.beats[0]!;
const qs = c.questions.filter((q) => q.beatId === beat.id);
const fresh = (): LearnerState => ({ ...newLearner(c, 'x', null, 30), sealed: [] });
const at = (days: number, hours = 0) => T0 + days * DAY_MS + hours * 3600_000;
/** An answer at a normal pace for this question. */
const ans = (q: Question, when: number, correct = true, ratio = 0.8, extra: Partial<Attempt> = {}): Attempt =>
  ({ questionId: q.id, correct, ms: q.expectedSeconds * 1000 * ratio, at: when, context: 'recall', ...extra });
const step = (s: LearnerState) => s.memory[beat.id]!.step;
const dueIn = (s: LearnerState, from: number) => s.memory[beat.id]!.dueDay - utcDay(from);

describe('review ladder', () => {
  it('the founder’s case: two right answers on the day a topic is learned are both “tomorrow”, fast or slow', () => {
    let s = fresh();
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(0), true, 2.5)); // slow, sure
    expect(dueIn(s, at(0))).toBe(1);
    s = applyAttempt(s, qs[1] ?? qs[0]!, ans(qs[1] ?? qs[0]!, at(0, 0.1), true, 0.2)); // fast, unsure: used to give 37 days
    expect(dueIn(s, at(0))).toBe(1);
    expect(step(s)).toBe(0);
  });

  it('climbs 1 → 3 → 7 → 14 days on right answers after each gap', () => {
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, at(0)));
    let day = 0;
    for (const gap of [3, 7, 14, 30]) {
      day += STEPS[step(s)]!;
      s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(day)));
      expect(dueIn(s, at(day))).toBe(gap);
    }
  });

  it('a miss always sends the topic back to tomorrow, from any step', () => {
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, at(0)));
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(1)));
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(4)));
    expect(step(s)).toBe(2);
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(5), false));
    expect(step(s)).toBe(0);
    expect(dueIn(s, at(5))).toBe(1);
    expect(s.memory[beat.id]!.lapses).toBe(1);
  });

  it('right but hesitant, or after peeking at the lesson, repeats the same gap', () => {
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, at(0)));
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(1)));
    expect(dueIn(s, at(1))).toBe(3);
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(4), true, 3)); // slow for this learner
    expect(dueIn(s, at(4))).toBe(3);
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(7), true, 0.8, { assisted: true }));
    expect(dueIn(s, at(7))).toBe(3);
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(10)));
    expect(dueIn(s, at(10))).toBe(7);
  });

  it('an early right answer leaves the schedule alone', () => {
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, at(0)));
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(1)));
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(4)));
    const before = s.memory[beat.id]!;
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(5))); // 1 day into a 7-day gap
    expect(s.memory[beat.id]!.step).toBe(before.step);
    expect(s.memory[beat.id]!.dueDay).toBe(before.dueDay);
  });

  it('“tomorrow” is a calendar day: learned late in the evening, due the next morning', () => {
    const local = (t: number) => Math.floor((t - 5 * 3600_000) / DAY_MS); // a UTC-5 learner
    const evening = Date.UTC(2027, 0, 5, 3, 30); // 22:30 local, Jan 4
    const morning = Date.UTC(2027, 0, 5, 12); // 07:00 local, Jan 5
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, evening), local);
    const plan = planSession(c, s, morning, { dayOf: local });
    expect(plan.cards.some((card) => card.beatId === beat.id && card.type === 'recall')).toBe(true);
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, morning), local);
    expect(s.memory[beat.id]!.step).toBe(1);
  });

  it('hesitation is judged against the learner’s own pace', () => {
    expect(isHesitant(undefined, 30_000 * 1.0, 30)).toBe(false);
    expect(isHesitant(undefined, 30_000 * 1.6, 30)).toBe(true);
    let slowReader = PACE_PRIOR;
    for (let i = 0; i < 20; i++) slowReader = updatePace(slowReader, 30_000 * 1.5, 30);
    expect(isHesitant(slowReader, 30_000 * 1.6, 30)).toBe(false); // normal for them
    expect(isHesitant(slowReader, 30_000 * 3.5, 30)).toBe(true);
    expect(isHesitant(slowReader, 30_000 * 20, 30)).toBe(false); // walked away: no signal
  });

  it('locks in at the one-week gap and unlocks when overdue', () => {
    let s = applyAttempt(fresh(), qs[0]!, ans(qs[0]!, at(0)));
    expect(beatStatus(s, beat.id, at(0))).toBe('learning');
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(1)));
    expect(beatStatus(s, beat.id, at(1))).toBe('learning');
    s = applyAttempt(s, qs[0]!, ans(qs[0]!, at(4)));
    expect(beatStatus(s, beat.id, at(4))).toBe('durable');
    expect(beatStatus(s, beat.id, at(20))).not.toBe('durable');
  });

  it('climb() is pure and starts every topic at tomorrow', () => {
    const r = climb(null, false, false, at(0), utcDay);
    expect(r.move).toBe('start');
    expect(r.rung.step).toBe(0);
    expect(r.rung.dueDay).toBe(utcDay(at(0)) + 1);
  });
});
