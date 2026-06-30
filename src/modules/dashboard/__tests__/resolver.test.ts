import { describe, expect, it } from 'vitest';
import type { LearnerState, TopicRef } from '@/contracts';
import { resolveNextAction, isExamSoon, EXAM_SOON_DAYS } from '../resolver';

const topic = (score: number, title = 'Thermodynamics'): TopicRef => ({
  topicId: '11111111-1111-1111-1111-111111111111',
  title,
  score,
});

const base: LearnerState = {
  userId: '00000000-0000-0000-0000-000000000000',
  hasCompletedDiagnostic: true,
  targetClass: '4th',
  examDate: null,
  daysUntilExam: null,
  dueReviewCount: 0,
  averageMastery: 60,
  weakestTopic: null,
  nextUnmasteredTopic: null,
};

describe('resolveNextAction — decision order (CLAUDE.md §6)', () => {
  it('1. routes a learner with no diagnostic to the diagnostic, even if other signals exist', () => {
    const action = resolveNextAction({
      ...base,
      hasCompletedDiagnostic: false,
      dueReviewCount: 5,
      examDate: '2030-01-10',
      daysUntilExam: 3,
      weakestTopic: topic(10),
      nextUnmasteredTopic: topic(10),
    });
    expect(action.type).toBe('diagnostic');
    expect(action.href).toContain('diagnostic');
  });

  it('2. prioritizes due reviews over exam drilling and next topic', () => {
    const action = resolveNextAction({
      ...base,
      dueReviewCount: 3,
      examDate: '2030-01-10',
      daysUntilExam: 5,
      weakestTopic: topic(10),
      nextUnmasteredTopic: topic(10),
    });
    expect(action.type).toBe('review');
    expect(action.label).toContain('3');
    expect(action.href).toBe('/review');
  });

  it('2. shows the review count in the label', () => {
    const action = resolveNextAction({ ...base, dueReviewCount: 1 });
    expect(action.type).toBe('review');
    expect(action.label).toContain('1');
    // Plural (n>1) still works
    const multi = resolveNextAction({ ...base, dueReviewCount: 3 });
    expect(multi.label).toContain('3');
  });

  it('3. drills the weakest topic when exam is soon and the topic is weak', () => {
    const weak = topic(30, 'Boiler Safety');
    const action = resolveNextAction({
      ...base,
      examDate: '2030-01-10',
      daysUntilExam: 7,
      averageMastery: 40,
      weakestTopic: weak,
      nextUnmasteredTopic: topic(55),
    });
    expect(action.type).toBe('drill_weak');
    expect(action.topicId).toBe(weak.topicId);
    expect(action.href).toContain('topic=');
  });

  it('3. does NOT drill when exam is soon but the weakest topic is not actually weak', () => {
    const action = resolveNextAction({
      ...base,
      examDate: '2030-01-10',
      daysUntilExam: 7,
      averageMastery: 70,
      weakestTopic: topic(60), // >= WEAK_TOPIC_MASTERY (50)
      nextUnmasteredTopic: topic(60),
    });
    expect(action.type).not.toBe('drill_weak');
  });

  it('4. runs an exam sim when exam is soon and mastery is exam-ready', () => {
    const action = resolveNextAction({
      ...base,
      examDate: '2030-01-10',
      daysUntilExam: 5,
      averageMastery: 85,
      weakestTopic: topic(82),
      nextUnmasteredTopic: null,
    });
    expect(action.type).toBe('exam_sim');
    expect(action.href).toBe('/exam');
  });

  it('5. advances to the next unmastered topic when no exam pressure', () => {
    const next = topic(40, 'Steam Tables');
    const action = resolveNextAction({ ...base, nextUnmasteredTopic: next });
    expect(action.type).toBe('next_topic');
    expect(action.topicId).toBe(next.topicId);
    // Canonical: "advance" funnels into the in-path learning flow, not the tutor.
    expect(action.href).toBe('/learn');
  });

  it('5. advances to next topic when exam-ready but exam is far away (not soon)', () => {
    const action = resolveNextAction({
      ...base,
      examDate: '2030-12-31',
      daysUntilExam: 200,
      averageMastery: 90,
      nextUnmasteredTopic: topic(70),
    });
    expect(action.type).toBe('next_topic');
  });

  it('6. falls back to explore_catalog when nothing else applies', () => {
    const action = resolveNextAction({
      ...base,
      averageMastery: 95,
      weakestTopic: topic(90),
      nextUnmasteredTopic: null,
    });
    expect(action.type).toBe('explore_catalog');
    expect(action.href).toBe('/courses');
  });

  it('ALWAYS returns an action for every plausible state (never null)', () => {
    const states: LearnerState[] = [
      base,
      { ...base, hasCompletedDiagnostic: false },
      { ...base, dueReviewCount: 9 },
      { ...base, examDate: '2030-01-01', daysUntilExam: 1, weakestTopic: topic(5) },
      { ...base, examDate: '2030-01-01', daysUntilExam: 1, averageMastery: 90 },
      { ...base, nextUnmasteredTopic: topic(0) },
      { ...base, averageMastery: 0, examDate: '2030-01-01', daysUntilExam: -5 },
    ];
    for (const s of states) {
      const a = resolveNextAction(s);
      expect(a).toBeTruthy();
      expect(a.label.length).toBeGreaterThan(0);
      expect(a.href.length).toBeGreaterThan(0);
      expect(a.reason.length).toBeGreaterThan(0);
    }
  });

  it('treats an overdue exam (negative days) as "soon" so it still drills/simulates', () => {
    const action = resolveNextAction({
      ...base,
      examDate: '2020-01-01',
      daysUntilExam: -10,
      averageMastery: 30,
      weakestTopic: topic(20),
    });
    expect(action.type).toBe('drill_weak');
  });
});

describe('isExamSoon', () => {
  it('is false with no exam date', () => {
    expect(isExamSoon({ examDate: null, daysUntilExam: null })).toBe(false);
  });

  it('is true at the boundary and false beyond it', () => {
    expect(isExamSoon({ examDate: '2030-01-01', daysUntilExam: EXAM_SOON_DAYS })).toBe(true);
    expect(isExamSoon({ examDate: '2030-01-01', daysUntilExam: EXAM_SOON_DAYS + 1 })).toBe(false);
  });

  it('is true for an exam today or in the past', () => {
    expect(isExamSoon({ examDate: '2030-01-01', daysUntilExam: 0 })).toBe(true);
    expect(isExamSoon({ examDate: '2030-01-01', daysUntilExam: -3 })).toBe(true);
  });
});
