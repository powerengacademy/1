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
// Coverage-aware pre-mock score (audit C1a). The number is a depth + breadth
// blend: 100 * (0.6 * fractionAtOrAboveTarget + 0.4 * meanMasteryOfTouched).
// Early effort must MOVE it; full mastery reaches ~100; the gate is untouched.
// ---------------------------------------------------------------------------
describe('computeReadiness — coverage-aware pre-mock score (C1a)', () => {
  // 40-objective class: 3 mastered cold (100), 37 untouched (0, no attempts).
  const worked = Array.from({ length: 40 }, (_, i) =>
    ro(
      i < 3
        ? { objectiveId: `m${i}`, mastery: 100, attempts: 8 }
        : { objectiveId: `u${i}`, mastery: 0, attempts: 0 },
    ),
  );

  it('early depth on a few objectives registers immediately (not the old ~8)', () => {
    const r = computeReadiness({ objectives: worked, mocks: [] });
    // fractionAtOrAbove = 3/40 = 0.075 ; meanTouched = 100
    // 100 * (0.6*0.075 + 0.4*1.0) = 44.5 -> 45. The old raw weighted mean was 8.
    expect(r.score).toBe(45);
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

  it('full mastery across every objective reaches 100 (breadth + depth both saturated)', () => {
    const r = computeReadiness({
      objectives: Array.from({ length: 12 }, (_, i) =>
        ro({ objectiveId: `s${i}`, mastery: 100, attempts: 10 }),
      ),
      mocks: [],
    });
    expect(r.score).toBe(100);
  });

  it('cannot reach 100 on depth alone — breadth is still required (honesty preserved)', () => {
    // Every objective touched but only a FEW above the 65 line: breadth term is
    // small, so the score stays well below 100 even though touched depth is high.
    const objs = Array.from({ length: 20 }, (_, i) =>
      ro(
        i < 2
          ? { objectiveId: `hi${i}`, mastery: 100, attempts: 8 }
          : { objectiveId: `lo${i}`, mastery: 40, attempts: 8 },
      ),
    );
    const r = computeReadiness({ objectives: objs, mocks: [] });
    // fractionAtOrAbove = 2/20 = 0.1 ; meanTouched = (2*100 + 18*40)/20 = 46
    // 100 * (0.6*0.1 + 0.4*0.46) = 6 + 18.4 = 24.4 -> 24
    expect(r.score).toBe(24);
    expect(r.score).toBeLessThan(100);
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
