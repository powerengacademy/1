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
const timedPass: MockRecord = { paperId: 'paper-A', paperCode: '4A', score: 0.74, timed: true };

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

  it('fires ready only with no holes AND >= REQUIRED_MOCKS timed mocks >= 70%', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 82 }), ro({ objectiveId: 'o2', mastery: 75 })],
      mocks: Array.from({ length: REQUIRED_MOCKS }, () => timedPass),
    });
    expect(r.ready).toBe(true);
  });

  it('does not count untimed or sub-70 mocks toward the gate', () => {
    const r = computeReadiness({
      objectives: [ro({ objectiveId: 'o1', mastery: 80 })],
      mocks: [
        { paperId: 'paper-A', paperCode: '4A', score: 0.9, timed: false },
        { paperId: 'paper-A', paperCode: '4A', score: 0.66, timed: true },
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
