import { describe, expect, it } from 'vitest';
import { planTodaySession, planWeek, remediationFor, type CoachObjective } from '../coach';

function co(p: Partial<CoachObjective> & { objectiveId: string; mastery: number; band: CoachObjective['band'] }): CoachObjective {
  return {
    title: `Obj ${p.objectiveId}`,
    sectionId: 's1',
    sectionTitle: 'Boilers',
    effectiveMastery: p.mastery,
    attempts: 6,
    dueReviewCount: 0,
    servable: true,
    hasLesson: true,
    questionCount: 8,
    weight: 1,
    ...p,
  };
}

const base = {
  today: '2026-06-21',
  examDate: null,
  daysUntilExam: null,
  srsDueTotal: 0,
  resume: null,
  qualifyingMocks: 0,
};

describe('planTodaySession', () => {
  it('leads with due reviews, capped, rolling the overflow forward', () => {
    const plan = planTodaySession({
      ...base,
      srsDueTotal: 100,
      objectives: [co({ objectiveId: 'o1', mastery: 40, band: 'weak' })],
    });
    expect(plan.items[0]!.type).toBe('review');
    expect(plan.reviewOverflow).toBe(75); // 100 - REVIEW_CARD_CAP(25)
  });

  it('then targets the weakest sub-65 objective', () => {
    const plan = planTodaySession({
      ...base,
      objectives: [
        co({ objectiveId: 'strong', mastery: 90, band: 'solid' }),
        co({ objectiveId: 'weakest', mastery: 20, band: 'weak' }),
        co({ objectiveId: 'mid', mastery: 55, band: 'weak' }),
      ],
    });
    const firstObjective = plan.items.find((i) => i.objectiveId);
    expect(firstObjective?.objectiveId).toBe('weakest');
    // a solid objective is never scheduled
    expect(plan.items.some((i) => i.objectiveId === 'strong')).toBe(false);
  });

  it('respects the session budget', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      co({ objectiveId: `o${i}`, mastery: 30, band: 'weak' }),
    );
    const plan = planTodaySession({ ...base, objectives: many }, 40);
    expect(plan.estMinutes).toBeLessThanOrEqual(45);
  });

  it('flags being behind pace and weaves in a mock as the exam nears', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      co({ objectiveId: `o${i}`, mastery: 30, band: 'weak' }),
    );
    const plan = planTodaySession({
      ...base,
      examDate: '2026-06-28',
      daysUntilExam: 7,
      objectives: many,
    });
    expect(plan.behind).toBe(true);
    expect(plan.items.some((i) => i.type === 'mock')).toBe(true);
  });

  it('falls back to continuing the path when nothing is urgent', () => {
    const plan = planTodaySession({
      ...base,
      objectives: [co({ objectiveId: 'o1', mastery: 90, band: 'solid' })],
      resume: { objectiveId: 'oNext', title: 'Next', href: '/learn/oNext' },
    });
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0]!.type).toBe('continue');
  });
});

describe('planWeek', () => {
  it('paces objectives across the weeks left', () => {
    const objs = Array.from({ length: 10 }, (_, i) => co({ objectiveId: `o${i}`, mastery: 30, band: 'weak' }));
    const wk = planWeek({ ...base, examDate: '2026-07-19', daysUntilExam: 14, objectives: objs });
    expect(wk.weeksLeft).toBe(2);
    expect(wk.objectivesPerWeek).toBe(5);
    expect(wk.behind).toBe(false);
  });

  it('declares behind when the weekly pace is unsustainable', () => {
    const objs = Array.from({ length: 20 }, (_, i) => co({ objectiveId: `o${i}`, mastery: 30, band: 'weak' }));
    const wk = planWeek({ ...base, examDate: '2026-06-28', daysUntilExam: 7, objectives: objs });
    expect(wk.behind).toBe(true);
  });
});

describe('remediationFor', () => {
  it('returns a reteach + targeted follow-up payload grounded in the objective', () => {
    const r = remediationFor({ objectiveId: 'o1', title: 'Relief valves', sectionTitle: 'Boiler Safety', hasLesson: true });
    expect(r.objectiveId).toBe('o1');
    expect(r.reteachHref).toBe('/learn/o1');
    expect(r.followUpHref).toBe('/practice?topic=o1');
    expect(r.misconceptionPrompt).toContain('Relief valves');
    expect(r.strategy).toBe('reteach_then_targeted_followup');
  });
});
