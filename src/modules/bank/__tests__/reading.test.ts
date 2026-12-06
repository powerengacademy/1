import { describe, expect, it } from 'vitest';
import { computeReading, readingTrace, weightAttempts, READING_RULES, type ReadingAttempt } from '../reading';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 5, 12);
const SECTIONS = [
  { id: 'a', title: 'A', weight: 0.5 },
  { id: 'b', title: 'B', weight: 0.3 },
  { id: 'c', title: 'C', weight: 0.2 },
];

let seq = 0;
function answers(section: string, right: number, wrong: number, atMs = NOW - DAY): ReadingAttempt[] {
  const out: ReadingAttempt[] = [];
  for (let i = 0; i < right; i++) out.push({ questionId: `q${seq++}`, sectionId: section, correct: true, atMs });
  for (let i = 0; i < wrong; i++) out.push({ questionId: `q${seq++}`, sectionId: section, correct: false, atMs });
  return out;
}

describe('weightAttempts (Cold Read)', () => {
  it('counts a first sighting in full and a recent right repeat at the warm weight', () => {
    const w = weightAttempts([
      { questionId: 'x', sectionId: 'a', correct: true, atMs: NOW - 5 * DAY },
      { questionId: 'x', sectionId: 'a', correct: true, atMs: NOW - DAY },
    ]);
    expect(w.map((a) => a.w)).toEqual([1, 0.25]);
  });
  it('always counts a miss in full, and a faded repeat is cold again', () => {
    const w = weightAttempts([
      { questionId: 'x', sectionId: 'a', correct: true, atMs: NOW - 90 * DAY },
      { questionId: 'x', sectionId: 'a', correct: false, atMs: NOW - 85 * DAY },
      { questionId: 'x', sectionId: 'a', correct: true, atMs: NOW - DAY },
    ]);
    expect(w.map((a) => a.w)).toEqual([1, 1, 1]);
  });
});

describe('computeReading', () => {
  it('says nothing until there is enough evidence', () => {
    const r = computeReading(SECTIONS, answers('a', 3, 2), { asOfMs: NOW });
    expect(r.measured).toBe(false);
    expect(r.point).toBeNull();
  });

  it('approaches the weighted rate once every section is well measured', () => {
    const r = computeReading(
      SECTIONS,
      [...answers('a', 80, 20), ...answers('b', 60, 40), ...answers('c', 40, 60)],
      { asOfMs: NOW },
    );
    // 0.5*0.8 + 0.3*0.6 + 0.2*0.4 = 0.66, less the small PROVEN_K discount
    expect(r.point).toBeGreaterThanOrEqual(58);
    expect(r.point).toBeLessThanOrEqual(66);
    expect(r.coverage).toBeCloseTo(1);
    expect(r.high! - r.point!).toBeLessThan(10); // little left to prove
  });

  it('one unit done well is a small mark on the whole paper, not a pass (founder case)', () => {
    // 14 sections, one unit (7%) answered at 84%.
    const fourteen = Array.from({ length: 14 }, (_, i) => ({ id: `s${i}`, title: `S${i}`, weight: 1 }));
    const r = computeReading(fourteen, answers('s0', 34, 6), { asOfMs: NOW });
    expect(r.rightRate).toBe(85);
    expect(r.point).toBeLessThanOrEqual(7);
    expect(r.high).toBeGreaterThan(70); // the ceiling if the rest goes the same way
  });

  it('an untouched section adds nothing to the mark but is still in the ceiling', () => {
    const two = computeReading(SECTIONS, [...answers('a', 16, 4), ...answers('b', 12, 3)], { asOfMs: NOW });
    expect(two.coverage).toBeCloseTo(0.8);
    const c = two.sections.find((s) => s.id === 'c')!;
    expect(c.measured).toBe(false);
    expect(c.rate).toBeNull();
    const all = computeReading(
      SECTIONS,
      [...answers('a', 16, 4), ...answers('b', 12, 3), ...answers('c', 8, 2)],
      { asOfMs: NOW },
    );
    expect(all.point!).toBeGreaterThan(two.point!); // proving section c raises the mark
    expect(two.high!).toBeGreaterThan(two.point! + 15);
  });

  it('cannot be pumped by repeating the same right answers', () => {
    const base = answers('a', 5, 10);
    const repeats: ReadingAttempt[] = [];
    for (let d = 1; d <= 20; d++) {
      for (const a of base.filter((x) => x.correct)) repeats.push({ ...a, atMs: NOW - DAY + d * 60_000 });
    }
    const honest = computeReading(SECTIONS, base, { asOfMs: NOW });
    const gamed = computeReading(SECTIONS, [...base, ...repeats], { asOfMs: NOW });
    const rateA = (r: typeof honest) => r.sections.find((s) => s.id === 'a')!.rate!;
    // 100 warm repeats at 0.25 move it, but nowhere near "all right".
    expect(rateA(gamed) - rateA(honest)).toBeLessThan(45);
    expect(rateA(gamed)).toBeLessThan(85);
  });

  it('ignores answers outside the window', () => {
    const old = answers('a', 50, 0, NOW - (READING_RULES.WINDOW_DAYS + 5) * DAY);
    const r = computeReading(SECTIONS, old, { asOfMs: NOW });
    expect(r.measured).toBe(false);
  });
});

describe('readingTrace', () => {
  it('returns one point per day, oldest first, and only from data up to that day', () => {
    const t = readingTrace(SECTIONS, answers('a', 20, 5, NOW - 2 * DAY + 1000), NOW, 7);
    expect(t).toHaveLength(7);
    expect(t[0]!.dayOffset).toBe(-6);
    expect(t[3]!.point).toBeNull(); // before the answers existed
    expect(t[6]!.point).not.toBeNull();
  });
});
