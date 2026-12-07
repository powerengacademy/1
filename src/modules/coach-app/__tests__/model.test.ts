import { describe, expect, it } from 'vitest';
import { course, lessons } from '../content';
import { CALIBRATION_MIN, CORE_SHARE, PASS_LINE_SHARE, bestGrade, fitCalibration, merge, newProgress, newToYou, questionById, recordAnswer, retention, streakDays, studyMinutes, todayPlan, misses, missTree, redoOrder, newExam, paperBlueprint, examMinutes, PAPER_QUESTIONS, topicPace, bookTopics, lessonPlan, lessonViews, chapterExamInfo, newChapterExam, examName, WARMUP, MIXED_IN, type Exam, type Miss, type Progress, type SessionLog } from '../model';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 15);
const qs = course.questions.slice(0, 6);
const answer = (p: Progress, i: number, at: number, correct = true): Progress =>
  recordAnswer(p, { questionId: qs[i]!.id, correct, ms: 9000, at, context: 'check' });

describe('merge (two devices)', () => {
  it('keeps every answer from both devices, once', () => {
    const base = { ...newProgress('u', T0), setupAt: T0 };
    const a = answer(answer(base, 0, T0 + 1000), 1, T0 + 2000);
    const b = answer(answer(base, 2, T0 + 1500), 1, T0 + 2000); // same answer as on A
    const m = merge(a, b);
    expect(m.attempts.map((x) => x.questionId).sort()).toEqual([qs[0]!.id, qs[1]!.id, qs[2]!.id].sort());
    expect(Object.keys(m.state.exposure)).toHaveLength(3);
    expect(merge(b, a).attempts).toHaveLength(3);
  });

  it('newer settings win and the earliest setup is kept', () => {
    const a = { ...newProgress('u', T0), setupAt: T0, settingsAt: T0 + 10, state: { ...newProgress('u', T0).state, dailyMinutes: 30 } };
    const b = { ...newProgress('u', T0), setupAt: T0 + 50, settingsAt: T0 + 99, state: { ...newProgress('u', T0).state, dailyMinutes: 90 } };
    const m = merge(a, b);
    expect(m.state.dailyMinutes).toBe(90);
    expect(m.setupAt).toBe(T0);
  });

  it('a reset on one device erases the other device’s older answers', () => {
    const stale = answer(answer({ ...newProgress('u', T0), setupAt: T0 }, 0, T0 + 1000, false), 1, T0 + 2000);
    const resetAt = T0 + DAY;
    const fresh: Progress = { ...newProgress('u', resetAt), resetAt };
    for (const m of [merge(stale, fresh), merge(fresh, stale)]) {
      expect(m.attempts).toHaveLength(0);
      expect(m.sessions).toHaveLength(0);
      expect(m.setupAt).toBeNull();
      expect(m.state.traps).toHaveLength(0);
      expect(m.resetAt).toBe(resetAt);
    }
    // answers made after the reset survive
    const after = answer(fresh, 3, resetAt + 1000);
    expect(merge(stale, after).attempts.map((x) => x.questionId)).toEqual([qs[3]!.id]);
  });

  it('no reset: nothing is written for resetAt', () => {
    const p = { ...newProgress('u', T0), setupAt: T0 };
    expect('resetAt' in merge(p, p)).toBe(false);
  });
});

describe('retention (the Grades chart)', () => {
  it('puts the pass line at 1.5x the points a 65% rests on', () => {
    // 0.95r + 0.25(1 - r) = 0.65
    expect(0.95 * CORE_SHARE + 0.25 * (1 - CORE_SHARE)).toBeCloseTo(0.65, 10);
    expect(PASS_LINE_SHARE).toBeCloseTo(1.5 * CORE_SHARE, 10);
    const r = retention(newProgress('u', T0), T0);
    expect(r.series).toHaveLength(0);
    expect(r.line).toBe(Math.ceil(PASS_LINE_SHARE * r.total));
    expect(r.line).toBeLessThanOrEqual(r.total);
  });

  it('reads one point per day; points rise with spaced recalls and fade without them', () => {
    const q = qs[0]!;
    const right = (p: Progress, at: number): Progress => recordAnswer(p, { questionId: q.id, correct: true, ms: 0.8 * 1000 * questionById(q.id)!.expectedSeconds, at, context: 'recall' });
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    p = right(p, T0);
    const once = retention(p, T0 + 1000);
    expect(once.series).toHaveLength(1);
    expect(once.points).toBeGreaterThan(0); // one topic, partly held a week out
    expect(once.points).toBeLessThan(once.line);
    p = right(right(p, T0 + DAY), T0 + 4 * DAY); // spaced recalls after 1 and 3 days
    const spaced = retention(p, T0 + 4 * DAY + 1000);
    expect(spaced.points).toBeGreaterThan(once.points);
    const r = retention(p, T0 + 60 * DAY);
    expect(r.series.length).toBeGreaterThanOrEqual(60);
    expect(r.series.length).toBeLessThanOrEqual(62);
    expect(r.points).toBeLessThan(spaced.points); // two months unreviewed: fading
    expect(r.series.at(-1)!.at).toBe(T0 + 60 * DAY);
    for (let i = 1; i < r.series.length; i++) expect(r.series[i]!.at).toBeGreaterThan(r.series[i - 1]!.at);
  });

  it('calibrates to the learner: forgets faster than standard → k < 1, holds longer → k > 1', () => {
    const probes = (correct: boolean) => Array.from({ length: 12 }, (_, i) => ({ days: 3 + (i % 3), s: 3, correct }));
    expect(fitCalibration(probes(false)).k).toBeLessThan(0.6);
    expect(fitCalibration(probes(true)).k).toBeGreaterThan(1.2);
    expect(fitCalibration(probes(true).slice(0, CALIBRATION_MIN - 1)).k).toBe(1); // too little evidence
  });
});

describe('grade (founder: average of your best score on chapter exams)', () => {
  it('is empty until a chapter exam, then the best score per chapter, weighted by marks', () => {
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    expect(bestGrade(p).pct).toBeNull();
    const ch = course.chapters.find((c) => course.beats.some((b) => b.chapterId === c.id))!;
    const done = (score: number, n: number): Exam => ({ id: `c${n}`, kind: 'chapter', number: n, chapterIds: [ch.id], questionIds: [], startedAt: T0, endsAt: T0 + 1, answers: {}, flagged: [], finishedAt: T0 + n, score });
    p = { ...p, exams: [done(60, 1), done(80, 2), done(70, 3)] };
    expect(bestGrade(p).pct).toBe(80); // the best stands
    expect(bestGrade(p).chapters.find((c) => c.chapterId === ch.id)).toMatchObject({ pct: 80, tries: 3 });
    // A mock never counts toward the grade.
    p = { ...p, exams: [...p.exams, { ...done(100, 4), kind: 'mock' }] };
    expect(bestGrade(p).pct).toBe(80);
  });
});

describe('newToYou', () => {
  it('counts exam questions never answered before the exam started', () => {
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    p = answer(p, 0, T0);
    const e: Exam = { id: 'e1', number: 1, chapterIds: [], questionIds: [qs[0]!.id, qs[1]!.id, qs[2]!.id], startedAt: T0 + DAY, endsAt: T0 + DAY + 1, answers: {}, flagged: [], finishedAt: null, score: null };
    expect(newToYou(p, e)).toBe(2);
    const later = answer(p, 1, T0 + 2 * DAY); // answered after the exam started: still new at the time
    expect(newToYou(later, e)).toBe(2);
  });
});

describe('study time (founder: count only real time on questions and lessons)', () => {
  const log = (at: number, seconds: number, answered = 5, learned = 1): SessionLog => ({ at, seconds, answered, right: answered, learned, kind: 'daily' });
  const base = (): Progress => ({ ...newProgress('u', T0), setupAt: T0, state: { ...newProgress('u', T0).state, dailyMinutes: 180 } });

  it('adds every kind of study today and caps a log that counted a screen left open', () => {
    const p = { ...base(), sessions: [log(T0, 4 * 60), { ...log(T0 + 1000, 3 * 60), kind: 'review' as const }, log(T0 + 2000, 5 * 3600, 2, 0)] };
    // 4 + 3 min, and the 5-hour log of 2 answers counts at most 60 + 2 × 240 s = 9 min.
    expect(studyMinutes(p, T0 + 3000)).toBe(16);
  });

  it('counts exam time (time on the questions, never beyond the clock)', () => {
    const e: Exam = { id: 'e', number: 1, chapterIds: [], questionIds: ['a', 'b'], startedAt: T0, endsAt: T0 + 27 * 60_000, answers: { a: { label: 'a', ms: 90_000 }, b: { label: 'b', ms: 30_000 } }, flagged: [], finishedAt: T0 + 3 * 60_000, score: 50 };
    expect(studyMinutes({ ...base(), exams: [e] }, T0 + 4 * 60_000)).toBe(2);
  });

  it('today’s session is sized to what’s left of the daily target', () => {
    const fresh = todayPlan(base(), T0);
    const nearlyDone = todayPlan({ ...base(), sessions: [log(T0 - 1000, 175 * 60, 60, 10)] }, T0);
    expect(nearlyDone.seconds).toBeLessThan(fresh.seconds);
    expect(nearlyDone.seconds).toBeLessThanOrEqual(10 * 60);
  });

  it('a streak counts consecutive days and survives until today is studied', () => {
    const p = { ...base(), sessions: [log(T0 - 2 * DAY, 300), log(T0 - DAY, 300)] };
    expect(streakDays(p, T0)).toBe(2);
    expect(streakDays({ ...p, sessions: [...p.sessions, log(T0, 300)] }, T0)).toBe(3);
    expect(streakDays({ ...p, sessions: [log(T0 - 3 * DAY, 300)] }, T0)).toBe(0);
  });
});

describe('misses (Review: redo what you missed)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0), setupAt: T0 });

  it('a wrong answer joins the list, a right one takes it off, from any context', () => {
    let p = answer(base(), 0, T0, false);
    p = recordAnswer(p, { questionId: qs[1]!.id, correct: false, ms: 9000, at: T0 + 1, context: 'mock' });
    expect(misses(p).map((m) => m.questionId).sort()).toEqual([qs[0]!.id, qs[1]!.id].sort());
    p = recordAnswer(p, { questionId: qs[1]!.id, correct: true, ms: 9000, at: T0 + 2, context: 'review' });
    expect(misses(p).map((m) => m.questionId)).toEqual([qs[0]!.id]);
  });

  it('narrows to a chapter or a topic', () => {
    let p = base();
    for (let i = 0; i < 6; i++) p = answer(p, i, T0 + i, false);
    const beat = qs[0]!.beatId;
    expect(misses(p, { beatId: beat }).every((m) => m.beatId === beat)).toBe(true);
    const tree = missTree(p);
    expect(tree.reduce((n, c) => n + c.count, 0)).toBe(6);
    expect(tree.every((c) => c.topics.reduce((n, t) => n + t.count, 0) === c.count)).toBe(true);
    expect(misses(p, { chapterId: tree[0]!.chapterId })).toHaveLength(tree[0]!.count);
  });

  it('redoes the oldest first, never two from one topic in a row while another waits', () => {
    const m = (id: string, beatId: string, lastSeen: number): Miss => ({ questionId: id, beatId, chapterId: 'c', lastSeen });
    const order = redoOrder([m('a1', 'A', 1), m('a2', 'A', 2), m('a3', 'A', 3), m('b1', 'B', 4), m('c1', 'C', 5)]);
    expect(order[0]).toBe('a1');
    expect(order).toHaveLength(5);
    const beat = (id: string) => id[0];
    for (let i = 1; i < 4; i++) expect(beat(order[i]!)).not.toBe(beat(order[i - 1]!));
  });
});

describe('mock exam = the real 100-question paper', () => {
  it('draws each built chapter at its share of the 100, timed at the real pace', () => {
    const p = { ...newProgress('u', T0), setupAt: T0 };
    const e = newExam(p, 'u', T0);
    const bp = paperBlueprint(e);
    expect(bp.reduce((n, c) => n + c.share, 0)).toBe(PAPER_QUESTIONS);
    for (const c of bp) expect(c.supplied).toBeLessThanOrEqual(c.share);
    const built = bp.filter((c) => c.supplied > 0);
    expect(built.length).toBeGreaterThan(0);
    expect(e.questionIds.length).toBe(built.reduce((n, c) => n + c.supplied, 0));
    expect(e.endsAt - e.startedAt).toBe(examMinutes(e.questionIds.length) * 60_000);
    expect(examMinutes(100)).toBe(180);
  });
});

describe('daily topic pace (Today: "learn N new topics today to stay on track")', () => {
  it('spreads the whole book over the days before exam practice and counts down as you learn', () => {
    const p0 = { ...newProgress('u', T0), setupAt: T0, state: { ...newProgress('u', T0).state, examAt: T0 + 121 * DAY } };
    const a = topicPace(p0, T0)!;
    expect(a.perDay).toBe(Math.ceil(bookTopics() / (121 - 14)));
    expect(a.left).toBe(a.perDay);
    const p1 = answer(answer(p0, 0, T0 + 1000), 5, T0 + 2000);
    const b = topicPace(p1, T0 + 3000)!;
    expect(b.perDay).toBe(a.perDay); // fixed for the day
    expect(b.learnedToday).toBe(new Set([qs[0]!.beatId, qs[5]!.beatId]).size);
    expect(b.left).toBe(a.perDay - b.learnedToday);
    expect(b.available).toBe(a.available - b.learnedToday);
  });
});

describe('lessons (a chapter taught as a course)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0), setupAt: T0 });
  const l = lessons[0]!;

  it('groups every topic into lessons by textbook section, in book order', () => {
    expect(lessons.flatMap((x) => x.beatIds).sort()).toEqual(course.beats.map((b) => b.id).sort());
    expect(l.order).toBe(1);
    expect(l.intro).toBeTruthy();
  });

  it('teaches each new topic then checks it, and mixes an earlier one back in every third topic', () => {
    const cards = lessonPlan(base(), l.id, T0);
    const learnIds = cards.filter((c) => c.type === 'learn').map((c) => c.beatId);
    expect(learnIds).toEqual(l.beatIds);
    cards.forEach((c, i) => { if (c.type === 'learn' && cards[i + 1]) expect(['check', 'learn']).toContain(cards[i + 1]!.type); });
    const mixed = cards.filter((c) => c.reason === MIXED_IN);
    expect(mixed.length).toBe(Math.floor(l.beatIds.length / 3));
    expect(mixed[0]!.beatId).toBe(l.beatIds[0]); // topic 1 comes back after topic 3
  });

  it('resumes at the next topic with a warm-up on the last one learned', () => {
    let p = base();
    const first = course.questions.find((q) => q.beatId === l.beatIds[0] && !p.state.sealed.includes(q.id))!;
    p = recordAnswer(p, { questionId: first.id, correct: true, ms: 9000, at: T0, context: 'check' });
    const cards = lessonPlan(p, l.id, T0 + 60_000);
    expect(cards[0]).toMatchObject({ reason: WARMUP, beatId: l.beatIds[0] });
    expect(cards.find((c) => c.type === 'learn')!.beatId).toBe(l.beatIds[1]);
    expect(lessonViews(p, l.chapterId, T0)[0]).toMatchObject({ learned: 1, state: 'part', nextBeatId: l.beatIds[1] });
  });
});

describe('chapter exam', () => {
  it('unlocks once every topic is learned and asks one question per topic, cold and timed', () => {
    let p: Progress = { ...newProgress('u', T0), setupAt: T0 };
    const chId = lessons[0]!.chapterId;
    expect(chapterExamInfo(p, chId).ready).toBe(false);
    for (const b of course.beats.filter((x) => x.chapterId === chId)) {
      const q = course.questions.find((x) => x.beatId === b.id && !p.state.sealed.includes(x.id))!;
      p = recordAnswer(p, { questionId: q.id, correct: true, ms: 9000, at: T0, context: 'check' });
    }
    const info = chapterExamInfo(p, chId);
    expect(info.ready).toBe(true);
    const e = newChapterExam(p, 'u', chId, T0);
    expect(e.kind).toBe('chapter');
    expect(e.questionIds.length).toBe(info.questions);
    expect(new Set(e.questionIds.map((id) => questionById(id)!.beatId)).size).toBe(e.questionIds.length);
    expect(examName({ ...p, exams: [e] }, e)).toMatch(/chapter exam$/);
  });
});
