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
});
