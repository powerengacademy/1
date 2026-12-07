/**
 * @module coach/sim
 * Simulated learners, to tune and prove the engine before any real learner uses it.
 *
 * Each synthetic learner has a TRUE memory per beat (FSRS dynamics scaled by their
 * ability) that the engine cannot see. The engine only sees answers and response
 * times, exactly as in production. On exam day we score the learner's TRUE knowledge,
 * so we can check: does following the plan get them there, is the daily load
 * sustainable, and do mocks predict the real exam?
 */
import { DAY_MS, recallAt, review, type Grade } from './fsrs';
import { applyAttempt, newLearner } from './learner';
import { buildMock } from './mocks';
import { followUp, planSession, type Tuning } from './planner';
import { GUESS, SLIP, calibrate, pCorrect, progressByChapter, projectMark } from './progress';
import type { Attempt, Beat, Card, Chapter, Course, Objective, Question, QuestionKind } from './types';
import { EXPECTED_SECONDS } from './grade';

/** Small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 3A2-shaped synthetic course: chapter sizes from the book's page counts. */
export const PAGES_3A2 = [62, 40, 80, 74, 50, 52, 54, 66, 30, 64, 58, 40, 42, 56, 48];

export function syntheticCourse(opts: { pages?: number[]; beatsPerPage?: number; questionsPerBeat?: number; seed?: number } = {}): Course {
  const pages = opts.pages ?? PAGES_3A2;
  const bpp = opts.beatsPerPage ?? 3.2;
  const qpb = opts.questionsPerBeat ?? 2.2;
  const r = rng(opts.seed ?? 7);
  const total = pages.reduce((s, p) => s + p, 0);
  const chapters: Chapter[] = [];
  const objectives: Objective[] = [];
  const beats: Beat[] = [];
  const questions: Question[] = [];
  const kinds: QuestionKind[] = ['recall', 'recall', 'fill', 'multi', 'except', 'scenario', 'calc'];
  let order = 0;
  pages.forEach((p, ci) => {
    const chId = `ch${ci + 1}`;
    chapters.push({ id: chId, title: `Chapter ${ci + 1}`, order: ci + 1, weight: p / total });
    const nBeats = Math.round(p * bpp);
    const nObj = Math.max(3, Math.round(p / 6));
    for (let o = 0; o < nObj; o++) objectives.push({ id: `${chId}-o${o + 1}`, chapterId: chId, title: `Objective ${o + 1}`, order: o + 1 });
    for (let b = 0; b < nBeats; b++) {
      const id = `${chId}-b${b + 1}`;
      const nFacts = 1 + Math.floor(r() * 5);
      beats.push({
        id, chapterId: chId, objectiveId: `${chId}-o${Math.min(nObj, 1 + Math.floor((b / nBeats) * nObj))}`,
        order: order++, factIds: Array.from({ length: nFacts }, (_, f) => `${id}-f${f + 1}`),
        weight: 0, learnSeconds: 40 + nFacts * 12,
      });
      const nq = Math.max(1, Math.round(qpb + (r() - 0.5) * 2));
      for (let q = 0; q < nq; q++) {
        const lookup = (ci < 2 || ci === 13) && r() < 0.15;
        const kind: QuestionKind = lookup ? 'lookup' : kinds[Math.floor(r() * kinds.length)] ?? 'recall';
        questions.push({ id: `${id}-q${q + 1}`, beatId: id, factIds: [], kind, expectedSeconds: EXPECTED_SECONDS[kind], lookup });
      }
    }
  });
  // Exam likelihood: ~30% core, 40% likely, 30% peripheral. The exam samples core facts
  // more often (per-fact weight 3 : 1.5 : 0.5) — an assumption to replace with evidence from
  // the SOPEEC sample papers and bank.
  const TIER_W = { core: 3, likely: 1.5, peripheral: 0.5 } as const;
  for (const b of beats) { const x = r(); b.tier = x < 0.3 ? 'core' : x < 0.7 ? 'likely' : 'peripheral'; }
  // Beat weight: chapter weight split by fact count × tier likelihood.
  for (const c of chapters) {
    const bs = beats.filter((b) => b.chapterId === c.id);
    const units = bs.reduce((s, b) => s + b.factIds.length * TIER_W[b.tier ?? 'likely'], 0);
    for (const b of bs) b.weight = (c.weight * b.factIds.length * TIER_W[b.tier ?? 'likely']) / units;
  }
  return { paperId: '3A2-sim', chapters, objectives, beats, questions };
}

export interface LearnerProfile {
  name: string;
  /** Multiplies how fast true memory stabilises (0.7 slow … 1.3 quick). */
  ability: number;
  minutes: number;
  days: number;
  /** Chance of doing the session on a given day. */
  adherence: number;
  /** Share of beats already known before starting (experienced operators). */
  prior: number;
  seed: number;
}

export interface SimResult {
  profile: LearnerProfile;
  /** Expected mark from TRUE knowledge on exam day. */
  trueMark: number;
  /** One simulated 100-question sitting. */
  examScore: number;
  /** The engine's internal projection on exam day. */
  projected: number;
  /** The projection after mock calibration. */
  calibrated: number;
  mockScores: number[];
  coverage: number;
  durableFacts: number;
  avgMinutes: number;
  maxMinutes: number;
  peakRecalls: number;
  sessions: number;
}

interface TrueMem { s: number; d: number; last: number }

export function simulate(course: Course, p: LearnerProfile, tuning?: Partial<Tuning>): SimResult {
  const r = rng(p.seed);
  const start = Date.UTC(2027, 0, 4, 19);
  const examAt = start + p.days * DAY_MS;
  let state = newLearner(course, `sim-${p.seed}`, examAt, p.minutes);
  const truth = new Map<string, TrueMem>();
  const qById = new Map(course.questions.map((q) => [q.id, q]));
  for (const b of course.beats) if (r() < p.prior) truth.set(b.id, { s: 30 + r() * 60, d: 4, last: start });

  const answer = (q: Question, at: number, context: Attempt['context']): Attempt => {
    const t = truth.get(q.beatId);
    const tr = recallAt(t ?? null, at);
    const correct = r() < pCorrect(tr);
    // Response time: fluent when they know it, slower when unsure.
    const mu = correct && tr > 0.8 ? Math.log(0.7) : Math.log(1.35);
    const z = Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
    const ms = q.expectedSeconds * 1000 * Math.exp(mu + 0.4 * z);
    // Retrieval itself strengthens TRUE memory (testing effect), scaled by ability.
    if (t) {
      const g: Grade = correct ? (tr > 0.8 ? 3 : 2) : 1;
      const next = review(t, g, at);
      truth.set(q.beatId, { ...next, s: t.s + (next.s - t.s) * (next.s > t.s ? p.ability : 1) });
    }
    return { questionId: q.id, correct, ms, at, context };
  };

  let sessions = 0;
  let mins: number[] = [];
  let peakRecalls = 0;
  let lastMockAt: number | null = null;
  const mockScores: number[] = [];
  let mockNo = 0;
  const usedInMocks: string[] = [];
  const calib: { projected: number; actual: number }[] = [];

  for (let day = 0; day < p.days; day++) {
    const at0 = start + day * DAY_MS;
    if (r() > p.adherence) continue;
    const plan = planSession(course, state, at0, { lastMockAt, tuning });
    if (plan.suggestMock) {
      mockNo++;
      const mock = buildMock(course, state, { learnerKey: `sim-${p.seed}`, number: mockNo, usedInMocks });
      usedInMocks.push(...mock.questionIds);
      let right = 0;
      const stateBeforeMock = state;
      for (const id of mock.questionIds) {
        const q = qById.get(id);
        if (!q) continue;
        const a = answer(q, at0, 'mock');
        if (a.correct) right++;
        state = applyAttempt(state, q, a);
      }
      mockScores.push((100 * right) / Math.max(1, mock.questionIds.length));
      calib.push({ projected: projectMark(course, stateBeforeMock, at0).mark, actual: (100 * right) / Math.max(1, mock.questionIds.length) });
      lastMockAt = at0;
      mins.push(mock.minutes);
      sessions++;
      continue;
    }
    let t = at0;
    let secs = 0;
    const queue: Card[] = [...plan.cards];
    const usedToday = new Set(plan.cards.map((c) => c.questionId).filter((x): x is string => !!x));
    peakRecalls = Math.max(peakRecalls, plan.recalls);
    let retries = 0;
    const budgetSec = p.minutes * 60;
    while (queue.length) {
      const card = queue.shift();
      if (!card) break;
      secs += card.seconds;
      t += card.seconds * 1000;
      if (card.type === 'learn') {
        if (!truth.has(card.beatId)) truth.set(card.beatId, { s: 1.5 * p.ability, d: 5, last: t });
        continue;
      }
      const q = card.questionId ? qById.get(card.questionId) : undefined;
      if (!q) continue;
      const a = answer(q, t, card.type === 'trap' ? 'trap' : card.type === 'exam' ? 'exam-card' : card.type === 'check' ? 'check' : 'recall');
      state = applyAttempt(state, q, a);
      const f = retries < 6 && secs < budgetSec ? followUp(course, state, card, a.correct, t, usedToday) : null;
      if (f && f.questionId) {
        usedToday.add(f.questionId);
        queue.splice(Math.min(4, queue.length), 0, f);
        retries++;
      }
    }
    sessions++;
    mins.push(secs / 60);
  }

  const exR = rng(p.seed + 1);
  let trueMark = 0;
  for (const b of course.beats) trueMark += b.weight * pCorrect(recallAt(truth.get(b.id) ?? null, examAt));
  // One real sitting: 100 questions drawn by beat weight.
  let score = 0;
  for (let i = 0; i < 100; i++) {
    let x = exR();
    let pick = course.beats[0];
    for (const b of course.beats) { x -= b.weight; if (x <= 0) { pick = b; break; } }
    const tr = recallAt(pick ? truth.get(pick.id) ?? null : null, examAt);
    if (exR() < tr * (1 - SLIP) + (1 - tr) * GUESS) score++;
  }
  const prog = progressByChapter(course, state, examAt - 1);
  const facts = prog.reduce((s, c) => s + c.facts, 0);
  mins = mins.length ? mins : [0];
  return {
    profile: p,
    trueMark: 100 * trueMark,
    examScore: score,
    projected: projectMark(course, state, examAt).mark,
    calibrated: calibrate(projectMark(course, state, examAt).mark, calib),
    mockScores,
    coverage: (100 * Object.keys(state.memory).length) / course.beats.length,
    durableFacts: (100 * prog.reduce((s, c) => s + c.factsDurable, 0)) / Math.max(1, facts),
    avgMinutes: mins.reduce((s, m) => s + m, 0) / mins.length,
    maxMinutes: Math.max(...mins),
    peakRecalls,
    sessions,
  };
}
