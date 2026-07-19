import { describe, expect, it } from 'vitest';
import { computeReadiness, REQUIRED_MOCKS, type MockRecord, type ReadinessObjective } from '../readiness';

function ro(p: Partial<ReadinessObjective> & { objectiveId: string; mastery: number }): ReadinessObjective {
  return {
    title: `Obj ${p.objectiveId}`,
    sectionId: 's1',
    sectionTitle: 'Section',
    paperId: 'paper-A',
    paperCode: '4A',
    weight: 1,
    attempts: 8,
    ...p,
  };
}
const timedPass: MockRecord = { paperId: 'paper-A', paperCode: '4A', score: 0.88, timed: true };

describe('computeReadiness', () => {
  it('is NOT ready while any objective is below the 65 line (a hole)', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 90 }), ro({ objectiveId: 'o2', mastery: 50 })],
      mocks: [timedPass, timedPass],
    });
    expect(r.noHoles).toBe(false);
    expect(r.ready).toBe(false);
    expect(r.whatsLeft.map((w) => w.objectiveId)).toContain('o2');
  });

  it('is NOT ready when holes are closed but fewer than REQUIRED_MOCKS qualifying mocks', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 80 }), ro({ objectiveId: 'o2', mastery: 70 })],
      mocks: [timedPass], // only one
    });
    expect(r.noHoles).toBe(true);
    expect(r.qualifyingMocks).toBe(1);
    expect(r.ready).toBe(false);
  });

  it('fires ready only with no holes AND >= REQUIRED_MOCKS timed mocks >= 85%', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 82 }), ro({ objectiveId: 'o2', mastery: 75 })],
      mocks: Array.from({ length: REQUIRED_MOCKS }, () => timedPass),
    });
    expect(r.ready).toBe(true);
  });

  it('does not count untimed or sub-85 mocks toward the gate', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 80 })],
      mocks: [
        { paperId: 'paper-A', paperCode: '4A', score: 0.9, timed: false },
        { paperId: 'paper-A', paperCode: '4A', score: 0.8, timed: true },
      ],
    });
    expect(r.qualifyingMocks).toBe(0);
    expect(r.ready).toBe(false);
  });

  it('orders whatsLeft by the heaviest gap first (gap x weight)', () => {
    const r = computeReadiness({
      objectives: [
        ro({ objectiveId: 'light', mastery: 60, weight: 1 }), // gap 5, light
        ro({ objectiveId: 'heavy', mastery: 40, weight: 10 }), // gap 25, heavy
      ],
      mocks: [],
    });
    expect(r.whatsLeft[0]!.objectiveId).toBe('heavy');
  });

  it('uses mastery-only basis with no mocks, blended basis with mocks', () => {
    const noMock = computeReadiness({ objectives: [ro({ objectiveId: 'o1', mastery: 80 })], mocks: [] });
    expect(noMock.basis).toBe('mastery_only');
    const withMock = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 80 })],
      mocks: [timedPass],
    });
    expect(withMock.basis).toBe('mastery_and_mock');
  });
});

// ---------------------------------------------------------------------------
// SOPEEC-weighted pre-mock score (founder spec, 2026-07-19). The number is the
// exam-weighted mean of effective mastery — a predicted exam mark. Heavy
// objectives move it more than light ones; it can't read "ready" without
// covering the marks; full mastery reaches 100; the gate is untouched.
// ---------------------------------------------------------------------------
describe('computeReadiness — SOPEEC-weighted pre-mock score', () => {
  it('a mastered HEAVY objective dominates a mastered light one (weighting is live)', () => {
    // Master the heavy (weight 10) objective, light (weight 1) untouched.
    const heavyMastered = computeReadiness({
      objectives: [
        ro({ objectiveId: 'heavy', mastery: 100, weight: 10 }),
        ro({ objectiveId: 'light', mastery: 0, weight: 1, attempts: 0 }),
      ],
      mocks: [],
    });
    // (10*100 + 1*0) / 11 = 90.9 -> 91: you secured the marks that matter.
    expect(heavyMastered.score).toBe(91);

    // Same masteries, swapped: master only the light one -> readiness is small.
    const lightMastered = computeReadiness({
      objectives: [
        ro({ objectiveId: 'heavy', mastery: 0, weight: 10, attempts: 0 }),
        ro({ objectiveId: 'light', mastery: 100, weight: 1 }),
      ],
      mocks: [],
    });
    // (10*0 + 1*100) / 11 = 9.09 -> 9: a trivial objective barely moves it.
    expect(lightMastered.score).toBe(9);
    expect(heavyMastered.score).toBeGreaterThan(lightMastered.score);
  });

  it('equal-weight objectives reduce to the honest fraction of marks earned', () => {
    // 40 equal-weight objectives, 3 mastered cold: you have ~3/40 of the marks.
    const worked = Array.from({ length: 40 }, (_, i) =>
      ro(
        i < 3
          ? { objectiveId: `m${i}`, mastery: 100, attempts: 8 }
          : { objectiveId: `u${i}`, mastery: 0, attempts: 0 },
      ),
    );
    const r = computeReadiness({ objectives: worked, mocks: [] });
    // (3*100) / 40 = 7.5 -> 8. Honest: mastering the HEAVY ones (which the path
    // steers to first) is what climbs it fast in the real, weighted syllabus.
    expect(r.score).toBe(8);
    expect(r.basis).toBe('mastery_only');
  });

  it('an all-untouched class is 0', () => {
    const r = computeReadiness({
      objectives: Array.from({ length: 10 }, (_, i) =>
        ro({ objectiveId: `u${i}`, mastery: 0, attempts: 0 }),
      ),
      mocks: [],
    });
    expect(r.score).toBe(0);
  });

  it('full mastery across every objective reaches 100', () => {
    const r = computeReadiness({
      objectives: Array.from({ length: 12 }, (_, i) =>
        ro({ objectiveId: `s${i}`, mastery: 100, attempts: 10, weight: (i % 4) + 1 }),
      ),
      mocks: [],
    });
    expect(r.score).toBe(100);
  });

  it('cannot read ready without covering the marks — untouched weight holds it down', () => {
    // Two objectives fully mastered, eighteen untouched, all equal weight.
    const objs = Array.from({ length: 20 }, (_, i) =>
      ro(
        i < 2
          ? { objectiveId: `hi${i}`, mastery: 100, attempts: 8 }
          : { objectiveId: `lo${i}`, mastery: 0, attempts: 0 },
      ),
    );
    const r = computeReadiness({ objectives: objs, mocks: [] });
    // (2*100) / 20 = 10. You've earned ~10% of the marks; the number says so.
    expect(r.score).toBe(10);
    expect(r.score).toBeLessThan(100);
  });

  it('falls back to a plain mean when no weights were derived (degenerate guard)', () => {
    const r = computeReadiness({
      objectives: [
        ro({ objectiveId: 'a', mastery: 80, weight: 0 }),
        ro({ objectiveId: 'b', mastery: 40, weight: 0 }),
      ],
      mocks: [],
    });
    // Σweight = 0 -> plain mean (80 + 40) / 2 = 60, not a divide-by-zero.
    expect(r.score).toBe(60);
  });

  it('keeps the 50/50 mock blend once a mock exists', () => {
    const objs = Array.from({ length: 12 }, (_, i) =>
      ro({ objectiveId: `s${i}`, mastery: 100, attempts: 10 }),
    );
    // masteryReadiness = 100, bestMock = 88 -> round(0.5*100 + 0.5*88) = 94
    const r = computeReadiness({ objectives: objs, mocks: [timedPass] });
    expect(r.masteryReadiness).toBe(100);
    expect(r.bestMock).toBe(88);
    expect(r.score).toBe(94);
    expect(r.basis).toBe('mastery_and_mock');
  });

  it('the green-light GATE is unchanged by the new score (still needs no holes + 10 mocks)', () => {
    // A high score (full breadth+depth) with fewer than REQUIRED_MOCKS is NOT ready.
    const objs = Array.from({ length: 12 }, (_, i) =>
      ro({ objectiveId: `s${i}`, mastery: 100, attempts: 10 }),
    );
    const nearReady = computeReadiness({
      objectives: objs,
      mocks: Array.from({ length: REQUIRED_MOCKS - 1 }, () => timedPass),
    });
    expect(nearReady.noHoles).toBe(true);
    expect(nearReady.ready).toBe(false);
    const ready = computeReadiness({
      objectives: objs,
      mocks: Array.from({ length: REQUIRED_MOCKS }, () => timedPass),
    });
    expect(ready.ready).toBe(true);
  });
});
