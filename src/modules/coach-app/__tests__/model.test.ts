import { describe, expect, it } from 'vitest';
import { paper3A2 } from './setup-3a2';
import { BAKE_GAPS, baking, finishExam, upgrade, rebuild, bestGrade, chapterViews, dueReviews, lockedIn, merge, newProgress, newToYou, practiceQuestions, questionById, recordAnswer, reviewSummary, reviewTree, studyMinutes, redoOrder, newExam, paperBlueprint, examMinutes, PAPER_QUESTIONS, topicPace, bookTopics, startPace, lessonPlan, lessonViews, nextLesson, chapterExamInfo, newChapterExam, examName, REREAD, type Exam, type Miss, type Progress, type SessionLog } from '../model';

const { correctOf, course, lessons } = paper3A2;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1, 15);
const qs = course.questions.slice(0, 6);
const answer = (p: Progress, i: number, at: number, correct = true): Progress =>
  recordAnswer(p, { questionId: qs[i]!.id, correct, ms: 9000, at, context: 'check' });

describe('merge (two devices)', () => {
  it('keeps every answer from both devices, once', () => {
    const base = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
    const a = answer(answer(base, 0, T0 + 1000), 1, T0 + 2000);
    const b = answer(answer(base, 2, T0 + 1500), 1, T0 + 2000); // same answer as on A
    const m = merge(a, b);
    expect(m.attempts.map((x) => x.questionId).sort()).toEqual([qs[0]!.id, qs[1]!.id, qs[2]!.id].sort());
    expect(Object.keys(m.state.exposure)).toHaveLength(3);
    expect(merge(b, a).attempts).toHaveLength(3);
  });

  it('newer settings win and the earliest setup is kept', () => {
    const a = { ...newProgress('u', T0, '3A2'), setupAt: T0, settingsAt: T0 + 10, state: { ...newProgress('u', T0, '3A2').state, dailyMinutes: 30 } };
    const b = { ...newProgress('u', T0, '3A2'), setupAt: T0 + 50, settingsAt: T0 + 99, state: { ...newProgress('u', T0, '3A2').state, dailyMinutes: 90 } };
    const m = merge(a, b);
    expect(m.state.dailyMinutes).toBe(90);
    expect(m.setupAt).toBe(T0);
  });

  it('a reset on one device erases the other device’s older answers', () => {
    const stale = answer(answer({ ...newProgress('u', T0, '3A2'), setupAt: T0 }, 0, T0 + 1000, false), 1, T0 + 2000);
    const resetAt = T0 + DAY;
    const fresh: Progress = { ...newProgress('u', resetAt, '3A2'), resetAt };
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
    const p = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
    expect('resetAt' in merge(p, p)).toBe(false);
  });
});

describe('grade (founder: average of your best score on chapter exams)', () => {
  it('is empty until a chapter exam, then the best score per chapter, weighted by marks', () => {
    let p: Progress = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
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
    let p: Progress = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
    p = answer(p, 0, T0);
    const e: Exam = { id: 'e1', number: 1, chapterIds: [], questionIds: [qs[0]!.id, qs[1]!.id, qs[2]!.id], startedAt: T0 + DAY, endsAt: T0 + DAY + 1, answers: {}, flagged: [], finishedAt: null, score: null };
    expect(newToYou(p, e)).toBe(2);
    const later = answer(p, 1, T0 + 2 * DAY); // answered after the exam started: still new at the time
    expect(newToYou(later, e)).toBe(2);
  });
});

describe('study time (founder: count only real time on questions and lessons)', () => {
  const log = (at: number, seconds: number, answered = 5, learned = 1): SessionLog => ({ at, seconds, answered, right: answered, learned, kind: 'daily' });
  const base = (): Progress => ({ ...newProgress('u', T0, '3A2'), setupAt: T0, state: { ...newProgress('u', T0, '3A2').state, dailyMinutes: 180 } });

  it('adds every kind of study today and caps a log that counted a screen left open', () => {
    const p = { ...base(), sessions: [log(T0, 4 * 60), { ...log(T0 + 1000, 3 * 60), kind: 'review' as const }, log(T0 + 2000, 5 * 3600, 2, 0)] };
    // 4 + 3 min, and the 5-hour log of 2 answers counts at most 60 + 2 × 240 s = 9 min.
    expect(studyMinutes(p, T0 + 3000)).toBe(16);
  });

  it('counts exam time (time on the questions, never beyond the clock)', () => {
    const e: Exam = { id: 'e', number: 1, chapterIds: [], questionIds: ['a', 'b'], startedAt: T0, endsAt: T0 + 27 * 60_000, answers: { a: { label: 'a', ms: 90_000 }, b: { label: 'b', ms: 30_000 } }, flagged: [], finishedAt: T0 + 3 * 60_000, score: 50 };
    expect(studyMinutes({ ...base(), exams: [e] }, T0 + 4 * 60_000)).toBe(2);
  });

});

describe('review = only wrong answers, spaced until baked in (founder 2026-12-07)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0, '3A2'), setupAt: T0 });
  const at = (p: Progress, i: number, t: number, correct: boolean, context: 'check' | 'review' | 'mock' | 'recall' = 'review') =>
    recordAnswer(p, { questionId: qs[i]!.id, correct, ms: 9000, at: t, context });

  it('a right answer is never scheduled; a wrong one comes back the next day', () => {
    let p = at(base(), 0, T0, true, 'check');
    expect(baking(p)).toHaveLength(0);
    p = at(p, 1, T0, false, 'check');
    expect(baking(p).map((b) => b.questionId)).toEqual([qs[1]!.id]);
    expect(dueReviews(p, T0)).toHaveLength(0); // not today
    expect(dueReviews(p, T0 + DAY)).toHaveLength(1); // tomorrow
  });

  it('goes 1 → 3 → 7 days, then is baked in; a right answer early changes nothing', () => {
    expect([...BAKE_GAPS]).toEqual([1, 3, 7]);
    let p = at(base(), 0, T0, false, 'check');
    p = at(p, 0, T0 + 3600_000, true, 'recall'); // same day: early
    expect(baking(p)[0]!.step).toBe(0);
    p = at(p, 0, T0 + DAY, true);
    expect(baking(p)[0]).toMatchObject({ step: 1 });
    expect(dueReviews(p, T0 + 3 * DAY)).toHaveLength(0);
    expect(dueReviews(p, T0 + 4 * DAY)).toHaveLength(1);
    p = at(p, 0, T0 + 4 * DAY, true);
    expect(baking(p)[0]).toMatchObject({ step: 2 });
    p = at(p, 0, T0 + 11 * DAY, true);
    expect(baking(p)).toHaveLength(0); // baked in
  });

  it('wrong again at any point starts it over, and exam misses count too', () => {
    const e = newExam(base(), 'u', T0);
    const qid = e.questionIds[0]!;
    const wrong = ['a', 'b', 'c', 'd'].find((l) => l !== correctOf(qid))!;
    let p = finishExam({ ...base(), exams: [{ ...e, answers: { [qid]: { label: wrong, ms: 9000 } } }] }, e.id, T0);
    const r = (t: number, correct: boolean) => (p = recordAnswer(p, { questionId: qid, correct, ms: 9000, at: t, context: 'review' }));
    r(T0 + DAY, true);
    r(T0 + 4 * DAY, false);
    expect(baking(p).find((b) => b.questionId === qid)).toMatchObject({ step: 0 });
    expect(dueReviews(p, T0 + 5 * DAY).some((b) => b.questionId === qid)).toBe(true);
  });

  it('narrows to a chapter or topic, and sums what is waiting', () => {
    let p = base();
    for (let i = 0; i < 6; i++) p = at(p, i, T0 + i, false, 'check');
    const tree = reviewTree(p, T0 + DAY);
    expect(tree.reduce((n, c) => n + c.count, 0)).toBe(6);
    expect(dueReviews(p, T0 + DAY, { beatId: qs[0]!.beatId }).every((b) => b.beatId === qs[0]!.beatId)).toBe(true);
    expect(reviewSummary(p, T0)).toMatchObject({ due: 0, waiting: 6 });
    expect(reviewSummary(p, T0 + DAY)).toMatchObject({ due: 6, waiting: 0 });
  });

  it('a topic with a wrong answer being baked in has its facts out of "locked in"', () => {
    let p = at(base(), 0, T0, true, 'check');
    const before = lockedIn(chapterViews(p)).locked;
    expect(before).toBeGreaterThan(0);
    const other = course.questions.find((q) => q.beatId === qs[0]!.beatId && q.id !== qs[0]!.id)!;
    p = recordAnswer(p, { questionId: other.id, correct: false, ms: 9000, at: T0 + 1, context: 'recall' });
    expect(lockedIn(chapterViews(p)).locked).toBeLessThan(before);
  });

  it('reviews the oldest first, never two from one topic in a row while another waits', () => {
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
    const p = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
    const e = newExam(p, 'u', T0);
    const bp = paperBlueprint(p, e);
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
    const p0 = { ...newProgress('u', T0, '3A2'), setupAt: T0, state: { ...newProgress('u', T0, '3A2').state, examAt: T0 + 121 * DAY } };
    const a = topicPace(p0, T0)!;
    expect(a.perDay).toBe(Math.ceil(bookTopics('3A2') / (121 - 14)));
    expect(a.left).toBe(a.perDay);
    const p1 = answer(answer(p0, 0, T0 + 1000), 5, T0 + 2000);
    const b = topicPace(p1, T0 + 3000)!;
    expect(b.perDay).toBe(a.perDay); // fixed for the day
    expect(b.learnedToday).toBe(new Set([qs[0]!.beatId, qs[5]!.beatId]).size);
    expect(b.left).toBe(a.perDay - b.learnedToday);
    expect(b.available).toBe(a.available - b.learnedToday);
    expect(startPace('3A2', T0 + 121 * DAY, T0)).toBe(a.perDay);
  });
});

describe('lessons (a chapter taught as a course)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0, '3A2'), setupAt: T0 });
  const l = lessons[0]!;

  it('groups every topic into lessons by textbook section, in book order', () => {
    expect(lessons.flatMap((x) => x.beatIds).sort()).toEqual(course.beats.map((b) => b.id).sort());
    expect(l.order).toBe(1);
    expect(l.title).toBeTruthy();
    expect(l.pages).toMatch(/^\d+-\d+$/);
  });

  it('is just teach then check, topic by topic: no warm-ups, nothing mixed in', () => {
    const cards = lessonPlan(base(), l.id);
    expect(cards.filter((c) => c.type === 'learn').map((c) => c.beatId)).toEqual(l.beatIds);
    expect(cards.every((c) => c.type === 'learn' || c.type === 'check')).toBe(true);
    cards.forEach((c, i) => { if (c.type === 'check') expect(cards[i - 1]).toMatchObject({ type: 'learn', beatId: c.beatId }); });
  });

  it('resumes at the next topic; a finished lesson goes through every topic again', () => {
    let p = base();
    const first = course.questions.find((q) => q.beatId === l.beatIds[0] && !p.state.sealed.includes(q.id))!;
    p = recordAnswer(p, { questionId: first.id, correct: true, ms: 9000, at: T0, context: 'check' });
    expect(lessonPlan(p, l.id)[0]).toMatchObject({ type: 'learn', beatId: l.beatIds[1] });
    expect(lessonViews(p, l.chapterId)[0]).toMatchObject({ learned: 1, state: 'part', nextBeatId: l.beatIds[1] });
    expect(nextLesson(p)?.lesson.id).toBe(l.id);
    expect(practiceQuestions(p, l.chapterId).every((id) => questionById('3A2', id)!.beatId === l.beatIds[0])).toBe(true);
    for (const id of l.beatIds.slice(1)) {
      const q = course.questions.find((x) => x.beatId === id && !p.state.sealed.includes(x.id))!;
      p = recordAnswer(p, { questionId: q.id, correct: true, ms: 9000, at: T0, context: 'check' });
    }
    const again = lessonPlan(p, l.id);
    expect(again.filter((c) => c.type === 'learn').every((c) => c.reason === REREAD)).toBe(true);
    expect(nextLesson(p)?.lesson.id).not.toBe(l.id);
  });
});

describe('chapter exam', () => {
  it('unlocks once every topic is learned and asks one question per topic, cold and timed', () => {
    let p: Progress = { ...newProgress('u', T0, '3A2'), setupAt: T0 };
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
    expect(new Set(e.questionIds.map((id) => questionById('3A2', id)!.beatId)).size).toBe(e.questionIds.length);
    expect(examName({ ...p, exams: [e] }, e)).toMatch(/chapter exam$/);
  });
});

describe('exams never move course progress (founder 2026-12-08)', () => {
  const base = (): Progress => ({ ...newProgress('u', T0, '3A2'), setupAt: T0 });
  const sit = (p: Progress, right: boolean, at = T0): Progress => {
    const e = newExam(p, 'u', at);
    const answers = Object.fromEntries(e.questionIds.map((id) => {
      const key = correctOf(id)!;
      const wrong = ['a', 'b', 'c', 'd'].find((l) => l !== key)!;
      return [id, { label: right ? key : wrong, ms: 9000 }];
    }));
    return finishExam({ ...p, exams: [...p.exams, { ...e, answers }] }, e.id, at + 1000);
  };

  it('a mock answered fully right leaves every chapter at 0% and locks nothing in', () => {
    const p = sit(base(), true);
    expect(p.exams[0]!.score).toBe(100);
    expect(chapterViews(p).every((c) => c.learned === 0 && c.pct === 0)).toBe(true);
    expect(lockedIn(chapterViews(p)).locked).toBe(0);
    expect(Object.keys(p.state.memory)).toHaveLength(0);
  });

  it('a wrong mock answer goes to Review the next day but changes no chapter %', () => {
    const p = sit(base(), false);
    expect(dueReviews(p, T0 + DAY).length).toBe(p.exams[0]!.questionIds.length);
    expect(chapterViews(p).every((c) => c.pct === 0)).toBe(true);
  });

  it('a wrong mock answer does not take learned facts out of "locked in"', () => {
    let p = recordAnswer(base(), { questionId: qs[0]!.id, correct: true, ms: 9000, at: T0, context: 'check' });
    const before = lockedIn(chapterViews(p)).locked;
    p = sit(p, false, T0 + 5000);
    expect(lockedIn(chapterViews(p)).locked).toBe(before);
  });

  it('reviewing a mock miss on an untaught topic does not count it as learned', () => {
    let p = sit(base(), false);
    const qid = p.exams[0]!.questionIds[0]!;
    p = recordAnswer(p, { questionId: qid, correct: true, ms: 9000, at: T0 + DAY, context: 'review' });
    expect(chapterViews(p).every((c) => c.learned === 0)).toBe(true);
    expect(baking(p).find((b) => b.questionId === qid)).toMatchObject({ step: 1 }); // still moves on in Review
    expect(chapterViews(rebuild(p)).every((c) => c.learned === 0)).toBe(true);
  });

  it('the topic pace ignores exam answers', () => {
    const p0 = { ...base(), state: { ...base().state, examAt: T0 + 121 * DAY } };
    expect(topicPace(sit(p0, true), T0 + 2000)!.learnedToday).toBe(0);
  });

  it('old saves with mock attempts are rebuilt without them', () => {
    // A save from before the fix: the mock answer was copied into the log and taught the topic.
    const taught = recordAnswer(base(), { questionId: qs[0]!.id, correct: true, ms: 9000, at: T0, context: 'check' });
    const old: Progress = { ...taught, attempts: taught.attempts.map((x) => ({ ...x, context: 'mock' as const })) };
    expect(Object.keys(old.state.memory)).toHaveLength(1);
    const fixed = upgrade(old);
    expect(fixed.attempts).toHaveLength(0);
    expect(Object.keys(fixed.state.memory)).toHaveLength(0);
  });
});
