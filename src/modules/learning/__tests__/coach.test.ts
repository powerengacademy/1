import { describe, expect, it } from 'vitest';
import {
  composeQuickSession,
  planTodaySession,
  planWeek,
  remediationFor,
  QUICK_DRILL_SIZE,
  QUICK_REVIEW_CAP,
  QUICK_SESSION_BUDGET_MIN,
  type CoachObjective,
} from '../coach';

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

describe('composeQuickSession', () => {
  const untouched = () =>
    co({ objectiveId: 'cold', mastery: 0, band: 'untouched', attempts: 0 });
  const resume = { objectiveId: 'oNext', title: 'Boiler mountings', href: '/learn/oNext' };

  it('composes dues + one warm drill on the weakest TOUCHED objective, within ten minutes', () => {
    const plan = composeQuickSession({
      ...base,
      srsDueTotal: 23,
      resume,
      objectives: [
        untouched(), // mastery 0 but never attempted — must NOT win the drill slot
        co({ objectiveId: 'warm54', mastery: 54, band: 'weak' }),
        co({ objectiveId: 'warm70', mastery: 70, band: 'shaky' }),
      ],
    });
    expect(plan.items[0]).toMatchObject({ type: 'review', href: '/review' });
    expect(plan.items[0]!.label).toBe(`Clear ${QUICK_REVIEW_CAP} reviews`);
    expect(plan.items[1]).toMatchObject({
      type: 'practice',
      objectiveId: 'warm54',
      href: `/practice?topic=warm54&session=${QUICK_DRILL_SIZE}`,
    });
    expect(plan.estMinutes).toBeLessThanOrEqual(QUICK_SESSION_BUDGET_MIN);
    expect(plan.items.length).toBeLessThanOrEqual(3);
    // Ends on a win — completion framing, not a guilt trip.
    expect(plan.closer).toMatch(/tomorrow's already staged/i);
  });

  it('dues only (nothing touched): reviews lead, one new beat closes — never a cold drill', () => {
    const plan = composeQuickSession({
      ...base,
      srsDueTotal: 5,
      resume,
      objectives: [untouched()],
    });
    expect(plan.items[0]).toMatchObject({ type: 'review', href: '/review' });
    expect(plan.items[0]!.label).toBe('Clear 5 reviews');
    expect(plan.items.some((i) => i.type === 'practice' || i.type === 'confirm')).toBe(false);
    // Budget has room, so the path beat stages tomorrow.
    expect(plan.items[1]).toMatchObject({ type: 'lesson', href: '/learn/oNext' });
    expect(plan.estMinutes).toBeLessThanOrEqual(QUICK_SESSION_BUDGET_MIN);
  });

  it('nothing due, nothing touched: read one beat of the current path lesson', () => {
    const plan = composeQuickSession({
      ...base,
      resume,
      objectives: [untouched()],
    });
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0]).toMatchObject({ type: 'lesson', href: '/learn/oNext' });
    expect(plan.items[0]!.label).toContain('Read one beat');
  });

  it('respects the ten-minute budget even against a deep backlog of dues and weak spots', () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      co({ objectiveId: `w${i}`, mastery: 30 + i, band: 'weak' }),
    );
    const plan = composeQuickSession({ ...base, srsDueTotal: 100, resume, objectives: many });
    expect(plan.estMinutes).toBeLessThanOrEqual(QUICK_SESSION_BUDGET_MIN);
    expect(plan.items.length).toBeLessThanOrEqual(3);
    // Reviews stay capped — the backlog never eats the whole window.
    expect(plan.items[0]!.label).toBe(`Clear ${QUICK_REVIEW_CAP} reviews`);
    // Exactly ONE drill (warm retrieval), not a stack of them.
    expect(plan.items.filter((i) => i.type === 'practice').length).toBe(1);
  });

  it('never drills an objective with zero attempts, even when its band is not untouched', () => {
    // mastery > 0 with attempts 0 (e.g. seeded reading) classifies 'weak' — still cold.
    const plan = composeQuickSession({
      ...base,
      resume,
      objectives: [
        co({ objectiveId: 'seeded', mastery: 30, band: 'weak', attempts: 0 }),
        co({ objectiveId: 'reallyTouched', mastery: 60, band: 'weak', attempts: 4 }),
      ],
    });
    const drill = plan.items.find((i) => i.type === 'practice');
    expect(drill?.objectiveId).toBe('reallyTouched');
  });

  it('labels a thin pool honestly (set capped by the objective’s question count)', () => {
    const plan = composeQuickSession({
      ...base,
      resume: null,
      objectives: [co({ objectiveId: 'thin', mastery: 40, band: 'weak', questionCount: 4 })],
    });
    expect(plan.items[0]!.label).toBe('Four on Obj thin');
  });

  it('returns an empty plan when there is truly nothing to serve (UI hides the control)', () => {
    const plan = composeQuickSession({ ...base, resume: null, objectives: [untouched()] });
    expect(plan.items).toHaveLength(0);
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
