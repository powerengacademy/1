import { READINESS_TARGET, SOLID_MASTERY } from './bands';

/**
 * @module modules/learning/readiness
 * The readiness instrument (CLAUDE.md §5.2, §5.5). "Exam-ready" fires ONLY when
 * BOTH hold: every objective clears 0.65 (no holes) AND the student has passed
 * >= REQUIRED_MOCKS full TIMED mocks at >= 85%. We still surface a 0-100 readiness
 * score and a precise "what's left to close" list before that — but the green light
 * is gated. Both bars are deliberate founder decisions (10 mocks at 85%, set
 * 2026-07-02), not the old 2-at-70%.
 */

export const MOCK_PASS_THRESHOLD = 0.85; // a "passed" mock for readiness purposes
export const REQUIRED_MOCKS = 10; // founder bar: 10 qualifying timed mocks to be exam-ready

export interface ReadinessObjective {
  objectiveId: string;
  title: string;
  sectionId: string;
  sectionTitle: string;
  paperId: string | null;
  paperCode: string | null;
  /** Relative exam weight for this objective (caller derives from section weighting). */
  weight: number;
  /** Effective mastery 0-100 (post SRS-decay). */
  mastery: number;
  attempts: number;
}

export interface MockRecord {
  paperId: string | null;
  paperCode: string | null;
  score: number; // 0..1
  timed: boolean;
}

export interface ReadinessInput {
  objectives: ReadinessObjective[];
  mocks: MockRecord[];
}

export interface ObjectiveGap {
  objectiveId: string;
  title: string;
  sectionTitle: string;
  mastery: number;
  gap: number; // points to the 65 line
  weightPct: number; // share of paper, for "close the heavy ones first"
}

export interface PaperReadiness {
  paperId: string | null;
  paperCode: string | null;
  score: number;
  noHoles: boolean;
  qualifyingMocks: number;
  ready: boolean;
}

export interface Readiness {
  /** 0-100 blended readiness score. */
  score: number;
  /** The strict green light (no holes AND >= REQUIRED_MOCKS timed mocks >=85%). */
  ready: boolean;
  basis: 'mastery_only' | 'mastery_and_mock';
  masteryReadiness: number; // weighted mean mastery 0-100
  bestMock: number | null; // 0-100
  qualifyingMocks: number; // timed mocks at/above threshold
  requiredMocks: number;
  noHoles: boolean;
  solidObjectives: number;
  totalObjectives: number;
  /** Objectives below the 0.65 line, heaviest gap first — exactly what's left. */
  whatsLeft: ObjectiveGap[];
  perPaper: PaperReadiness[];
  /** A short, honest readiness sentence. */
  message: string;
}

function weightedMastery(objs: ReadinessObjective[]): number {
  if (objs.length === 0) return 0;
  const totalW = objs.reduce((s, o) => s + Math.max(0, o.weight), 0);
  if (totalW <= 0) {
    return objs.reduce((s, o) => s + o.mastery, 0) / objs.length;
  }
  return objs.reduce((s, o) => s + o.mastery * Math.max(0, o.weight), 0) / totalW;
}

function scoreFor(objs: ReadinessObjective[], mocks: MockRecord[]): {
  score: number;
  masteryReadiness: number;
  bestMock: number | null;
  basis: 'mastery_only' | 'mastery_and_mock';
} {
  const masteryReadiness = Math.round(weightedMastery(objs));
  const submitted = mocks.filter((m) => Number.isFinite(m.score));
  const bestMock =
    submitted.length > 0 ? Math.round(Math.max(...submitted.map((m) => m.score)) * 100) : null;
  if (bestMock === null) {
    return { score: masteryReadiness, masteryReadiness, bestMock, basis: 'mastery_only' };
  }
  return {
    score: Math.round(0.5 * masteryReadiness + 0.5 * bestMock),
    masteryReadiness,
    bestMock,
    basis: 'mastery_and_mock',
  };
}

/** weightPct = the objective's share OF ITS OWN PAPER (not the whole class), so it
 *  reads correctly for multi-paper classes. */
function gapsFor(objs: ReadinessObjective[]): ObjectiveGap[] {
  const paperWeightSum = new Map<string, number>();
  for (const o of objs) {
    const key = o.paperId ?? '__none__';
    paperWeightSum.set(key, (paperWeightSum.get(key) ?? 0) + Math.max(0, o.weight));
  }
  return objs
    .filter((o) => o.mastery < READINESS_TARGET)
    .map((o) => {
      const denom = paperWeightSum.get(o.paperId ?? '__none__') ?? 0;
      return {
        objectiveId: o.objectiveId,
        title: o.title,
        sectionTitle: o.sectionTitle,
        mastery: Math.round(o.mastery),
        gap: Math.round(READINESS_TARGET - o.mastery),
        weightPct: denom > 0 ? Math.round((Math.max(0, o.weight) / denom) * 100) : 0,
      };
    })
    .sort((a, b) => b.gap * (b.weightPct + 1) - a.gap * (a.weightPct + 1));
}

export function computeReadiness(input: ReadinessInput): Readiness {
  const objs = input.objectives;
  const total = objs.length;
  const solid = objs.filter((o) => o.mastery >= SOLID_MASTERY).length;

  const { score, masteryReadiness, bestMock, basis } = scoreFor(objs, input.mocks);
  // A qualifying mock is a PER-PAPER timed mock at >=85% — the /mock-exam instrument. The
  // class-wide simulator (paperId null) and chapter exams never count toward exam-ready.
  const qualifyingMocks = input.mocks.filter(
    (m) => m.paperId != null && m.timed && m.score >= MOCK_PASS_THRESHOLD,
  ).length;
  const whatsLeft = gapsFor(objs);
  const noHoles = total > 0 && whatsLeft.length === 0;
  const ready = noHoles && qualifyingMocks >= REQUIRED_MOCKS;

  // Per-paper rollup.
  const byPaper = new Map<string, ReadinessObjective[]>();
  for (const o of objs) {
    const key = o.paperId ?? '__none__';
    const list = byPaper.get(key);
    if (list) list.push(o);
    else byPaper.set(key, [o]);
  }
  const perPaper: PaperReadiness[] = [...byPaper.entries()].map(([key, list]) => {
    const paperMocks = input.mocks.filter((m) => (m.paperId ?? '__none__') === key);
    const pScore = scoreFor(list, paperMocks).score;
    const pHoles = list.some((o) => o.mastery < READINESS_TARGET);
    const pQual = paperMocks.filter((m) => m.timed && m.score >= MOCK_PASS_THRESHOLD).length;
    return {
      paperId: list[0]?.paperId ?? null,
      paperCode: list[0]?.paperCode ?? null,
      score: pScore,
      noHoles: !pHoles && list.length > 0,
      qualifyingMocks: pQual,
      ready: !pHoles && list.length > 0 && pQual >= REQUIRED_MOCKS,
    };
  });

  let message: string;
  if (ready) {
    message = 'You are exam-ready: every objective is above the line and your timed mocks confirm it. Keep sharp with reviews.';
  } else if (!noHoles) {
    const n = whatsLeft.length;
    message = `${n} objective${n === 1 ? '' : 's'} still below the 65% line. Close ${n === 1 ? 'it' : 'the heaviest first'} to remove the holes.`;
  } else {
    const need = Math.max(0, REQUIRED_MOCKS - qualifyingMocks);
    message = `No holes left — now prove it under the clock. Pass ${need} more timed mock${need === 1 ? '' : 's'} at 85%+ to be exam-ready.`;
  }

  return {
    score,
    ready,
    basis,
    masteryReadiness,
    bestMock,
    qualifyingMocks,
    requiredMocks: REQUIRED_MOCKS,
    noHoles,
    solidObjectives: solid,
    totalObjectives: total,
    whatsLeft,
    perPaper,
    message,
  };
}
