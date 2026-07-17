import { describe, expect, it } from 'vitest';
import { buildLearningPath, type ObjectiveInput, type SectionInput } from '../path';

function obj(p: Partial<ObjectiveInput> & { objectiveId: string; sectionId: string }): ObjectiveInput {
  return {
    title: `Objective ${p.objectiveId}`,
    sortOrder: 0,
    hasLesson: true,
    questionCount: 8,
    mastery: 0,
    attempts: 0,
    dueReviewCount: 0,
    overdueReviewCount: 0,
    maxOverdueDays: 0,
    ...p,
  };
}

function section(id: string, sortOrder: number, objectives: ObjectiveInput[]): SectionInput {
  return { sectionId: id, title: `${id}. Section`, paperId: 'paper-A', paperCode: '4A', sortOrder, objectives };
}

describe('buildLearningPath', () => {
  it('compresses solid objectives and dwells on weak ones', () => {
    const path = buildLearningPath({
      sections: [
        section('s1', 0, [
          obj({ objectiveId: 'o1', sectionId: 's1', sortOrder: 0, mastery: 90, attempts: 8 }), // solid
          obj({ objectiveId: 'o2', sectionId: 's1', sortOrder: 1, mastery: 30, attempts: 4 }), // weak
        ]),
      ],
    });
    const [o1, o2] = path.sections[0]!.objectives;
    expect(o1!.band).toBe('solid');
    expect(o1!.compressed).toBe(true);
    expect(o1!.status).toBe('mastered');
    expect(o2!.band).toBe('weak');
    expect(o2!.dwell).toBe(true);
    expect(o2!.steps.some((s) => s.kind === 'practice')).toBe(true);
  });

  it('compresses a strong diagnostic into a confirmation set (skips full lesson)', () => {
    const path = buildLearningPath({
      sections: [section('s1', 0, [obj({ objectiveId: 'o1', sectionId: 's1', mastery: 88, attempts: 2 })])],
    });
    const o1 = path.sections[0]!.objectives[0]!;
    expect(o1.band).toBe('confirm');
    expect(o1.compressed).toBe(true);
    expect(o1.steps.some((s) => s.kind === 'confirm')).toBe(true);
    expect(o1.steps.some((s) => s.kind === 'lesson')).toBe(false);
  });

  it('resumes at the first servable, not-yet-solid objective', () => {
    const path = buildLearningPath({
      sections: [
        section('s1', 0, [
          obj({ objectiveId: 'o1', sectionId: 's1', sortOrder: 0, mastery: 95, attempts: 10 }), // solid -> skip
          obj({ objectiveId: 'o2', sectionId: 's1', sortOrder: 1, mastery: 50, attempts: 6 }), // weak -> resume here
        ]),
      ],
    });
    expect(path.resume?.objectiveId).toBe('o2');
    expect(path.sections[0]!.objectives[1]!.isResume).toBe(true);
  });

  it('soft-gates the chapter: complete only when every objective is solid', () => {
    const incomplete = buildLearningPath({
      sections: [
        section('s1', 0, [
          obj({ objectiveId: 'o1', sectionId: 's1', mastery: 90, attempts: 8 }),
          obj({ objectiveId: 'o2', sectionId: 's1', mastery: 55, attempts: 8 }),
        ]),
      ],
    });
    expect(incomplete.sections[0]!.chapterComplete).toBe(false);

    const complete = buildLearningPath({
      sections: [
        section('s1', 0, [
          obj({ objectiveId: 'o1', sectionId: 's1', mastery: 90, attempts: 8 }),
          obj({ objectiveId: 'o2', sectionId: 's1', mastery: 85, attempts: 8 }),
        ]),
      ],
    });
    expect(complete.sections[0]!.chapterComplete).toBe(true);
  });

  it('marks objectives without servable content as in_preparation and skips them in resume', () => {
    const path = buildLearningPath({
      sections: [
        section('s1', 0, [
          obj({ objectiveId: 'o1', sectionId: 's1', sortOrder: 0, hasLesson: false, questionCount: 0 }),
          obj({ objectiveId: 'o2', sectionId: 's1', sortOrder: 1, hasLesson: true, questionCount: 5 }),
        ]),
      ],
    });
    const o1 = path.sections[0]!.objectives[0]!;
    expect(o1.servable).toBe(false);
    expect(o1.status).toBe('in_preparation');
    expect(path.resume?.objectiveId).toBe('o2'); // skipped the unservable one
  });

  it('flags awaitingContent when nothing is servable yet (draft phase)', () => {
    const path = buildLearningPath({
      sections: [section('s1', 0, [obj({ objectiveId: 'o1', sectionId: 's1', hasLesson: false, questionCount: 0 })])],
    });
    expect(path.awaitingContent).toBe(true);
    expect(path.resume).toBeNull();
  });

  it('appends a review step when SRS is due', () => {
    const path = buildLearningPath({
      sections: [section('s1', 0, [obj({ objectiveId: 'o1', sectionId: 's1', mastery: 40, attempts: 5, dueReviewCount: 3 })])],
    });
    expect(path.sections[0]!.objectives[0]!.steps.some((s) => s.kind === 'review')).toBe(true);
  });

  describe('review decay on a raw-mastered objective (display consistency, fc0b776 finished)', () => {
    // mastery 85 @ 8 attempts => raw band 'solid'; overdue penalty
    // min(25, 4*3 + 9) = 21 => effective 64 => decayed band 'weak'.
    const decayedSolid = (id: string, sectionId: string, sortOrder = 0): ObjectiveInput =>
      obj({
        objectiveId: id,
        sectionId,
        sortOrder,
        mastery: 85,
        attempts: 8,
        dueReviewCount: 4,
        overdueReviewCount: 4,
        maxOverdueDays: 9,
      });

    it('keeps node status, band, steps, header count and section rollup on the raw band', () => {
      const path = buildLearningPath({ sections: [section('s1', 0, [decayedSolid('o1', 's1')])] });
      const s = path.sections[0]!;
      const o = s.objectives[0]!;
      // The node displays mastered (green check) ...
      expect(o.status).toBe('mastered');
      expect(o.band).toBe('solid');
      expect(o.compressed).toBe(true);
      expect(o.dwell).toBe(false);
      // ... its step list matches the check: review only, never "Study the lesson" ...
      expect(o.steps.map((st) => st.kind)).toEqual(['review']);
      // ... and every rollup a header renders agrees with the green node under it.
      expect(path.solidObjectives).toBe(1);
      expect(path.weakObjectives).toBe(0);
      expect(s.solidCount).toBe(1);
      expect(s.status).toBe('mastered');
      expect(s.chapterComplete).toBe(true);
      // Decay still shows: the due-review count drives the amber pip.
      expect(o.dueReviewCount).toBe(4);
      expect(o.effectiveMastery).toBe(64);
    });

    it('still resumes on the decayed objective, but the reason speaks decay-truth, never "weak spot"', () => {
      const path = buildLearningPath({ sections: [section('s1', 0, [decayedSolid('o1', 's1')])] });
      // Decay keeps its mechanical job: resume priority selects the neglected node.
      expect(path.resume?.objectiveId).toBe('o1');
      expect(path.sections[0]!.objectives[0]!.status).toBe('mastered');
      // The reason can never contradict the Mastered label the same screen shows.
      expect(path.resume!.reason).not.toMatch(/weak spot/i);
      expect(path.resume!.reason).toMatch(/mastered/i);
      expect(path.resume!.reason).toMatch(/review/i);
      // And the pointer routes to the node's only remaining step — its reviews.
      expect(path.resume!.href).toBe('/review');
    });

    it('a decayed-solid sibling never drags a mixed section rollup below its display', () => {
      const path = buildLearningPath({
        sections: [
          section('s1', 0, [
            decayedSolid('o1', 's1', 0),
            obj({ objectiveId: 'o2', sectionId: 's1', sortOrder: 1, mastery: 40, attempts: 6 }),
          ]),
        ],
      });
      const s = path.sections[0]!;
      expect(s.solidCount).toBe(1); // the green check still counts as solid
      expect(s.chapterComplete).toBe(false); // o2 is genuinely weak
      expect(path.weakObjectives).toBe(1); // only o2 — decay never fakes a raw hole
      // Decay priority: the neglected mastered node resurfaces before o2 ...
      expect(path.resume?.objectiveId).toBe('o1');
      // ... with the decay-truth reason, not a band the display contradicts.
      expect(path.resume!.reason).toMatch(/reviews due/i);
    });
  });

  it('keeps each paper\'s syllabus contiguous in a whole-class view instead of interleaving by raw sortOrder', () => {
    // Regression: paper 4A's sections (A, B, C...) and paper 4B's sections
    // (B1, B2, B3...) each have their OWN sortOrder sequence starting at 0.
    // Sorting the combined whole-class list by sortOrder alone previously
    // interleaved them (A, B1, B, B2, C, B3...) instead of A, B, C, ... B1, B2, B3.
    const paperA = (id: string, sortOrder: number): SectionInput => ({
      sectionId: id,
      title: `${id}. Paper A section`,
      paperId: 'paper-4a',
      paperCode: '4A',
      sortOrder,
      objectives: [obj({ objectiveId: `${id}-o1`, sectionId: id })],
    });
    const paperB = (id: string, sortOrder: number): SectionInput => ({
      sectionId: id,
      title: `${id}. Paper B section`,
      paperId: 'paper-4b',
      paperCode: '4B',
      sortOrder,
      objectives: [obj({ objectiveId: `${id}-o1`, sectionId: id })],
    });
    const path = buildLearningPath({
      sections: [paperA('A', 0), paperB('B1', 0), paperA('B', 1), paperB('B2', 1), paperA('C', 2)],
    });
    expect(path.sections.map((s) => s.sectionId)).toEqual(['A', 'B', 'C', 'B1', 'B2']);
  });
});
