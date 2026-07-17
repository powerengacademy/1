import { describe, it, expect } from 'vitest';
import {
  chooseResumePosition,
  forCurrentLesson,
  isAhead,
  lessonPositionFromRow,
  matchesCurrentFlow,
  parseLessonSnapshot,
  repairToCurrentFlow,
  sanitizeLessonPosition,
  type PersistedPhase,
  type ResumableFlowShape,
} from '../lesson-resume';

function pos(partial: Partial<PersistedPhase>): PersistedPhase {
  return {
    phase: 'orient',
    stepIndex: 0,
    practiceIndex: 0,
    masteryIndex: 0,
    masteryCorrect: 0,
    lessonCorrect: 0,
    lessonAnswered: 0,
    lessonId: null,
    ...partial,
  };
}

describe('sanitizeLessonPosition (FAIL-SAFE)', () => {
  it('round-trips a valid snapshot in every phase', () => {
    for (const phase of ['orient', 'teach', 'practice', 'mastery', 'done'] as const) {
      const p = pos({ phase, stepIndex: 3, lessonAnswered: 5 });
      expect(sanitizeLessonPosition(p)).toEqual(p);
    }
  });
  it('rejects non-objects and null', () => {
    expect(sanitizeLessonPosition(null)).toBeNull();
    expect(sanitizeLessonPosition('teach')).toBeNull();
    expect(sanitizeLessonPosition(42)).toBeNull();
  });
  it('rejects an unknown or missing phase', () => {
    expect(sanitizeLessonPosition(pos({ phase: 'review' as never }))).toBeNull();
    expect(sanitizeLessonPosition({ ...pos({}), phase: undefined })).toBeNull();
  });
  it('rejects negative, fractional, non-finite, and missing counters', () => {
    expect(sanitizeLessonPosition(pos({ stepIndex: -1 }))).toBeNull();
    expect(sanitizeLessonPosition(pos({ practiceIndex: 1.5 }))).toBeNull();
    expect(sanitizeLessonPosition(pos({ masteryIndex: Number.NaN }))).toBeNull();
    expect(sanitizeLessonPosition(pos({ lessonCorrect: Number.POSITIVE_INFINITY }))).toBeNull();
    expect(sanitizeLessonPosition({ ...pos({}), lessonAnswered: undefined })).toBeNull();
    expect(sanitizeLessonPosition({ ...pos({}), masteryCorrect: '2' })).toBeNull();
  });
  it('drops unknown extra fields', () => {
    expect(sanitizeLessonPosition({ ...pos({ phase: 'teach' }), extra: 'x' })).toEqual(
      pos({ phase: 'teach' }),
    );
  });
});

describe('parseLessonSnapshot', () => {
  it('parses a valid JSON snapshot', () => {
    const p = pos({ phase: 'practice', practiceIndex: 2 });
    expect(parseLessonSnapshot(JSON.stringify(p))).toEqual(p);
  });
  it('returns null for null / corrupt / malformed JSON', () => {
    expect(parseLessonSnapshot(null)).toBeNull();
    expect(parseLessonSnapshot('')).toBeNull();
    expect(parseLessonSnapshot('not json')).toBeNull();
    expect(parseLessonSnapshot(JSON.stringify({ phase: 'teach' }))).toBeNull();
  });
});

describe('lessonPositionFromRow', () => {
  it('maps a snake_case lesson_progress row to a snapshot', () => {
    expect(
      lessonPositionFromRow({
        phase: 'mastery',
        step_index: 4,
        practice_index: 2,
        mastery_index: 1,
        mastery_correct: 1,
        lesson_correct: 5,
        lesson_answered: 6,
        lesson_id: 'lesson-a',
      }),
    ).toEqual(
      pos({
        phase: 'mastery',
        stepIndex: 4,
        practiceIndex: 2,
        masteryIndex: 1,
        masteryCorrect: 1,
        lessonCorrect: 5,
        lessonAnswered: 6,
        lessonId: 'lesson-a',
      }),
    );
  });
  it('defaults lessonId to null when the column is absent (pre-migration row)', () => {
    expect(
      lessonPositionFromRow({
        phase: 'teach',
        step_index: 0,
        practice_index: 0,
        mastery_index: 0,
        mastery_correct: 0,
        lesson_correct: 0,
        lesson_answered: 0,
      }),
    ).toEqual(pos({ phase: 'teach' }));
  });
  it('returns null for a missing or invalid row', () => {
    expect(lessonPositionFromRow(null)).toBeNull();
    expect(lessonPositionFromRow(undefined)).toBeNull();
    expect(
      lessonPositionFromRow({
        phase: 'bogus',
        step_index: 0,
        practice_index: 0,
        mastery_index: 0,
        mastery_correct: 0,
        lesson_correct: 0,
        lesson_answered: 0,
      }),
    ).toBeNull();
  });
});

describe('isAhead', () => {
  it('orders phases orient < teach < practice < mastery < done', () => {
    expect(isAhead(pos({ phase: 'teach' }), pos({ phase: 'orient' }))).toBe(true);
    expect(isAhead(pos({ phase: 'practice' }), pos({ phase: 'teach', stepIndex: 99 }))).toBe(true);
    expect(isAhead(pos({ phase: 'mastery' }), pos({ phase: 'practice', practiceIndex: 9 }))).toBe(true);
    expect(isAhead(pos({ phase: 'done' }), pos({ phase: 'mastery', masteryIndex: 9 }))).toBe(true);
    expect(isAhead(pos({ phase: 'orient' }), pos({ phase: 'teach' }))).toBe(false);
  });
  it("compares the ACTIVE phase's cursor within one phase", () => {
    expect(isAhead(pos({ phase: 'teach', stepIndex: 3 }), pos({ phase: 'teach', stepIndex: 2 }))).toBe(true);
    expect(
      isAhead(pos({ phase: 'practice', practiceIndex: 2 }), pos({ phase: 'practice', practiceIndex: 3 })),
    ).toBe(false);
    expect(
      isAhead(pos({ phase: 'mastery', masteryIndex: 1 }), pos({ phase: 'mastery', masteryIndex: 0 })),
    ).toBe(true);
    // Stale cursors from EARLIER phases never decide "ahead".
    expect(
      isAhead(
        pos({ phase: 'practice', practiceIndex: 1, stepIndex: 0 }),
        pos({ phase: 'practice', practiceIndex: 1, stepIndex: 9 }),
      ),
    ).toBe(false);
  });
  it('is strict — an identical position is not ahead of itself', () => {
    const p = pos({ phase: 'teach', stepIndex: 2 });
    expect(isAhead(p, p)).toBe(false);
  });
});

describe('chooseResumePosition (the cross-device merge)', () => {
  const local = pos({ phase: 'teach', stepIndex: 2 });
  const serverAhead = pos({ phase: 'practice', practiceIndex: 1 });
  const serverBehind = pos({ phase: 'teach', stepIndex: 1 });

  it('uses the server position when local is empty (fresh device)', () => {
    expect(chooseResumePosition(null, serverAhead)).toEqual(serverAhead);
  });
  it('uses local when the server has nothing', () => {
    expect(chooseResumePosition(local, null)).toEqual(local);
    expect(chooseResumePosition(null, null)).toBeNull();
  });
  it('prefers the server ONLY when strictly ahead of local', () => {
    expect(chooseResumePosition(local, serverAhead)).toEqual(serverAhead);
    expect(chooseResumePosition(local, serverBehind)).toEqual(local);
  });
  it('keeps local on an exact tie (the in-flight tab is the source of truth)', () => {
    const serverTie = pos({ phase: 'teach', stepIndex: 2, lessonAnswered: 99 });
    expect(chooseResumePosition(local, serverTie)).toBe(local);
  });
  it("treats a 'done' snapshot on either side as nothing-to-resume", () => {
    const done = pos({ phase: 'done' });
    expect(chooseResumePosition(done, serverBehind)).toEqual(serverBehind);
    expect(chooseResumePosition(local, done)).toEqual(local);
    expect(chooseResumePosition(done, done)).toBeNull();
  });
});

describe('forCurrentLesson (content-swap staleness guard)', () => {
  it('passes through a position recorded against the current lesson', () => {
    const p = pos({ phase: 'mastery', masteryIndex: 2, lessonId: 'lesson-a' });
    expect(forCurrentLesson(p, 'lesson-a')).toBe(p);
  });
  it('discards a position recorded against a DIFFERENT (retired) lesson', () => {
    const p = pos({ phase: 'mastery', masteryIndex: 2, lessonId: 'lesson-old' });
    expect(forCurrentLesson(p, 'lesson-new')).toBeNull();
  });
  it('discards a position with no lessonId (pre-migration snapshot) against any current lesson', () => {
    const p = pos({ phase: 'practice', lessonId: null });
    expect(forCurrentLesson(p, 'lesson-a')).toBeNull();
  });
  it('passes through when neither has a lesson (objective with no lesson content)', () => {
    const p = pos({ phase: 'orient', lessonId: null });
    expect(forCurrentLesson(p, null)).toBe(p);
  });
  it('returns null for a null position', () => {
    expect(forCurrentLesson(null, 'lesson-a')).toBeNull();
  });
});

describe('matchesCurrentFlow (content-edit shape-shift guard)', () => {
  // Real corpus shape (3a1-t1-b "Trigonometry"): adding a concept tag to an
  // untagged question moved a check from position 21 to position 19, so a
  // stale 'teach' position with stepIndex 19 — recorded when index 19 was a
  // teach step — now resolves to a 'check' step in the re-tagged flow. Same
  // lessonId throughout; forCurrentLesson alone can never catch this.
  const flow: ResumableFlowShape = {
    steps: [
      { type: 'teach' },
      { type: 'teach' },
      { type: 'check' }, // index 2, was a teach step before the edit
      { type: 'teach' },
    ],
    practiceCount: 3,
    masteryCount: 2,
  };

  it('rejects a teach-phase position whose stepIndex now resolves to a check step', () => {
    const p = pos({ phase: 'teach', stepIndex: 2 });
    expect(matchesCurrentFlow(p, flow)).toBe(false);
  });

  it('accepts a teach-phase position whose stepIndex still resolves to a teach step', () => {
    const p = pos({ phase: 'teach', stepIndex: 1 });
    expect(matchesCurrentFlow(p, flow)).toBe(true);
  });

  it('rejects a teach-phase position past the end of the steps array', () => {
    const p = pos({ phase: 'teach', stepIndex: 99 });
    expect(matchesCurrentFlow(p, flow)).toBe(false);
  });

  it('rejects a practice-phase position at or past the shrunk practice pool', () => {
    const p = pos({ phase: 'practice', practiceIndex: 3 });
    expect(matchesCurrentFlow(p, flow)).toBe(false);
  });

  it('accepts a practice-phase position within the current pool', () => {
    const p = pos({ phase: 'practice', practiceIndex: 2 });
    expect(matchesCurrentFlow(p, flow)).toBe(true);
  });

  it('rejects a mastery-phase position at or past the shrunk mastery pool', () => {
    const p = pos({ phase: 'mastery', masteryIndex: 2 });
    expect(matchesCurrentFlow(p, flow)).toBe(false);
  });

  it('always accepts orient and done, which carry no cursor', () => {
    expect(matchesCurrentFlow(pos({ phase: 'orient' }), flow)).toBe(true);
    expect(matchesCurrentFlow(pos({ phase: 'done' }), flow)).toBe(true);
  });
});

describe('repairToCurrentFlow (never reset a learner — clamp, do not discard)', () => {
  // Same fixture as matchesCurrentFlow above: index 2 flipped from teach to check.
  const flow: ResumableFlowShape = {
    steps: [
      { type: 'teach' },
      { type: 'teach' },
      { type: 'check' }, // index 2, was a teach step before the edit
      { type: 'teach' },
    ],
    practiceCount: 3,
    masteryCount: 2,
  };

  it('returns an already-valid position unchanged', () => {
    const p = pos({ phase: 'teach', stepIndex: 1 });
    expect(repairToCurrentFlow(p, flow)).toBe(p);
  });

  it('a stale teach stepIndex advances to the next teach step forward', () => {
    const p = pos({ phase: 'teach', stepIndex: 2 });
    expect(repairToCurrentFlow(p, flow)).toEqual(pos({ phase: 'teach', stepIndex: 3 }));
  });

  it('a teach stepIndex past the end falls back to the LAST teach step (never orient)', () => {
    const p = pos({ phase: 'teach', stepIndex: 99 });
    expect(repairToCurrentFlow(p, flow)).toEqual(pos({ phase: 'teach', stepIndex: 3 }));
  });

  it('a lesson with zero teach steps is the one legitimate fallback to orient', () => {
    const empty: ResumableFlowShape = { steps: [{ type: 'check' }], practiceCount: 0, masteryCount: 0 };
    const p = pos({ phase: 'teach', stepIndex: 0 });
    expect(repairToCurrentFlow(p, empty)).toEqual(pos({ phase: 'orient', stepIndex: 0 }));
  });

  it('a shrunk practice pool clamps to the last available practice question', () => {
    const p = pos({ phase: 'practice', practiceIndex: 3 });
    expect(repairToCurrentFlow(p, flow)).toEqual(pos({ phase: 'practice', practiceIndex: 2 }));
  });

  it('a practice position within range is unchanged', () => {
    const p = pos({ phase: 'practice', practiceIndex: 2 });
    expect(repairToCurrentFlow(p, flow)).toBe(p);
  });

  it('practice pool emptied entirely moves to the start of mastery', () => {
    const noPractice: ResumableFlowShape = { ...flow, practiceCount: 0 };
    const p = pos({ phase: 'practice', practiceIndex: 1 });
    expect(repairToCurrentFlow(p, noPractice)).toEqual(pos({ phase: 'mastery', masteryIndex: 0 }));
  });

  it('practice AND mastery both emptied falls back to the last teach step', () => {
    const empty: ResumableFlowShape = { ...flow, practiceCount: 0, masteryCount: 0 };
    const p = pos({ phase: 'practice', practiceIndex: 1 });
    expect(repairToCurrentFlow(p, empty)).toEqual(pos({ phase: 'teach', stepIndex: 3 }));
  });

  it('the empty-pool clamp is GENERAL: both pools emptied zeroes a stale mastery cursor too, not just practiceIndex', () => {
    // A mastery cursor can be nonzero on a practice-phase position via the
    // step-rail review nav (jump back to practice keeps masteryIndex). Both
    // pools are gone — every question cursor must clamp to 0.
    const empty: ResumableFlowShape = { ...flow, practiceCount: 0, masteryCount: 0 };
    const p = pos({ phase: 'practice', practiceIndex: 1, masteryIndex: 5 });
    expect(repairToCurrentFlow(p, empty)).toEqual(pos({ phase: 'teach', stepIndex: 3 }));
  });

  it('mastery pool emptied (practice intact) falls back to teach and clamps the carried practice cursor into the CURRENT pool', () => {
    // The learner finished an 8-question practice pool (cursor 7) and was in
    // mastery; an edit empties mastery and shrinks practice to 2. The stale
    // cursor 7 must clamp to 1 — the runner indexes practiceQs with it when
    // the learner re-advances, and out-of-range would skip practice entirely.
    const noMastery: ResumableFlowShape = { ...flow, practiceCount: 2, masteryCount: 0 };
    const p = pos({ phase: 'mastery', masteryIndex: 4, practiceIndex: 7 });
    expect(repairToCurrentFlow(p, noMastery)).toEqual(
      pos({ phase: 'teach', stepIndex: 3, practiceIndex: 1 }),
    );
  });

  it('a shrunk mastery pool clamps to the last available mastery question', () => {
    const p = pos({ phase: 'mastery', masteryIndex: 2 });
    expect(repairToCurrentFlow(p, flow)).toEqual(pos({ phase: 'mastery', masteryIndex: 1 }));
  });

  it('orient and done are always returned unchanged', () => {
    const o = pos({ phase: 'orient' });
    const d = pos({ phase: 'done' });
    expect(repairToCurrentFlow(o, flow)).toBe(o);
    expect(repairToCurrentFlow(d, flow)).toBe(d);
  });
});

describe('repairToCurrentFlow — masteryCorrect clamp (a run can never carry more correct than answered)', () => {
  // Same fixture as above: practiceCount 3, masteryCount 2.
  const flow: ResumableFlowShape = {
    steps: [{ type: 'teach' }, { type: 'teach' }],
    practiceCount: 3,
    masteryCount: 2,
  };

  it('a shrunk mastery pool clamps masteryCorrect to the repaired cursor (2-of-3-answered can no longer grade as 2/2)', () => {
    // Saved against a 3-question set: 2 answered, both correct. The set shrank
    // to 2 — the cursor clamps to 1, so the saved correct count of 2 would
    // exceed the answers this run can still account for. Clamp it with it.
    const p = pos({ phase: 'mastery', masteryIndex: 2, masteryCorrect: 2 });
    expect(repairToCurrentFlow(p, flow)).toEqual(
      pos({ phase: 'mastery', masteryIndex: 1, masteryCorrect: 1 }),
    );
  });

  it('an in-range mastery position keeps its masteryCorrect untouched (no repair, no clamp)', () => {
    const p = pos({ phase: 'mastery', masteryIndex: 1, masteryCorrect: 1 });
    expect(repairToCurrentFlow(p, flow)).toBe(p);
  });

  it('mastery pool emptied -> teach zeroes masteryCorrect along with the cursor', () => {
    const noMastery: ResumableFlowShape = { ...flow, masteryCount: 0 };
    const p = pos({ phase: 'mastery', masteryIndex: 2, masteryCorrect: 2, practiceIndex: 1 });
    expect(repairToCurrentFlow(p, noMastery)).toEqual(
      pos({ phase: 'teach', stepIndex: 1, practiceIndex: 1 }),
    );
  });

  it('practice pool emptied -> mastery entry zeroes a stale masteryCorrect (rail-jump leftovers)', () => {
    // A practice-phase position can carry a nonzero masteryCorrect via the
    // step-rail review nav; entering mastery at cursor 0 must not keep it.
    const noPractice: ResumableFlowShape = { ...flow, practiceCount: 0 };
    const p = pos({ phase: 'practice', practiceIndex: 4, masteryCorrect: 2 });
    expect(repairToCurrentFlow(p, noPractice)).toEqual(
      pos({ phase: 'mastery', masteryIndex: 0, masteryCorrect: 0 }),
    );
  });

  it('both pools emptied -> teach zeroes every mastery counter too', () => {
    const empty: ResumableFlowShape = { ...flow, practiceCount: 0, masteryCount: 0 };
    const p = pos({ phase: 'practice', practiceIndex: 2, masteryIndex: 3, masteryCorrect: 3 });
    expect(repairToCurrentFlow(p, empty)).toEqual(pos({ phase: 'teach', stepIndex: 1 }));
  });
});
