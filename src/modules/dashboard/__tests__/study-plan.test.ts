import { describe, expect, it } from 'vitest';
import { buildStudyPlan, computeCountdown } from '../study-plan';

const TODAY = '2026-06-21';

describe('computeCountdown', () => {
  it('returns a null countdown with no exam date', () => {
    const c = computeCountdown(null, TODAY);
    expect(c.daysUntilExam).toBeNull();
    expect(c.isPast).toBe(false);
  });

  it('labels today / tomorrow / future days', () => {
    expect(computeCountdown('2026-06-21', TODAY).label).toBe('Today');
    expect(computeCountdown('2026-06-22', TODAY).label).toBe('Tomorrow');
    expect(computeCountdown('2026-07-01', TODAY).label).toBe('10 days');
  });

  it('labels past dates and flags isPast', () => {
    const c = computeCountdown('2026-06-20', TODAY);
    expect(c.daysUntilExam).toBe(-1);
    expect(c.isPast).toBe(true);
    expect(c.label).toBe('Yesterday');
    expect(computeCountdown('2026-06-11', TODAY).label).toBe('10 days ago');
  });
});

// buildStudyPlan no longer computes readiness/examReady (audit C3a — that was a
// second, divergent readiness engine). It owns ONLY the countdown + daily pacing;
// signature is now (topicsRemaining, examDate, today).
describe('buildStudyPlan', () => {
  it('suggests a daily topic target when an exam is upcoming and work remains', () => {
    // 10 topics remaining, 5 days out -> ceil(10/5) = 2 per day
    const plan = buildStudyPlan(10, '2026-06-26', TODAY);
    expect(plan.topicsPerDay).toBe(2);
    expect(plan.message).toContain('2 topics per day');
  });

  it('rounds the daily target up so the learner is not short', () => {
    // 10 topics, 4 days -> ceil(2.5) = 3
    const plan = buildStudyPlan(10, '2026-06-25', TODAY);
    expect(plan.topicsPerDay).toBe(3);
  });

  it('does not suggest a daily target when nothing is left to master', () => {
    const plan = buildStudyPlan(0, '2026-06-26', TODAY);
    expect(plan.topicsPerDay).toBeNull();
    expect(plan.message).toContain('exam-ready');
  });

  it('handles a passed exam date with guidance to update it', () => {
    const plan = buildStudyPlan(5, '2026-06-01', TODAY);
    expect(plan.topicsPerDay).toBeNull();
    expect(plan.countdown.isPast).toBe(true);
    expect(plan.message).toContain('passed');
  });

  it('prompts to set an exam date when none is set but work remains', () => {
    const plan = buildStudyPlan(4, null, TODAY);
    expect(plan.topicsPerDay).toBeNull();
    expect(plan.message).toContain('Set an exam date');
  });

  it('handles the brand-new empty state (no work remaining, no exam)', () => {
    const plan = buildStudyPlan(0, null, TODAY);
    expect(plan.topicsRemaining).toBe(0);
    expect(plan.topicsPerDay).toBeNull();
    // Nothing left → the message reads as the exam-ready pacing line.
    expect(plan.message).toContain('exam-ready');
  });
});
