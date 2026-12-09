'use client';
/**
 * Studying, three ways, one screen:
 *  - lesson:   each topic taught in short steps, then a question on it straight away.
 *  - review:   the wrong answers due back today (after 1, 3 and 7 days until they stick).
 *  - practice: every question on the topics you've learned in a chapter.
 * Pick an answer, then Check. A wrong answer anywhere goes to Review the next day; that's the
 * only thing that's ever scheduled. Time with the app in the background doesn't count.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, CheckCircle2, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AttemptContext, Card } from '@/coach/types';
import {
  BAKE_GAPS, REREAD, baking, chapterExamInfo, dayKey, daysUntil, dueReviews, fmtDay, lessonPlan, lessonViews, minutesLabel,
  practiceQuestions, questionById, recordAnswer, redoOrder, type SessionLog,
} from '../model';
import { useActiveTime } from '../active-time';
import { useCoach } from '../provider';
import { Prose, QuestionFigures, StepProse, lessonSteps } from '../prose';
import { TextGate } from '../text-gate';
import { useAccess } from '../access-context';
import { Locked } from './unlock';
import { Confirm, Sheet, ease, spring } from '../ui';
import { useTo, usePaper } from '../paper-provider';

export interface SessionScope { kind: 'lesson' | 'review' | 'practice'; lessonId?: string; chapterId?: string; beatId?: string; /** Exam-bank practice: any question in the chapter, a set at a time. */ all?: boolean }

/** Questions in one exam-bank practice set. */
export const BANK_SET = 20;

interface Verdict { correct: boolean; picked: string; note: { tone: 'ok' | 'warn' | 'plain'; text: string } | null }

const CONTEXT: Record<SessionScope['kind'], AttemptContext> = { lesson: 'check', review: 'review', practice: 'recall' };

/** "tomorrow" / "in 3 days (Thu, Dec 10)" */
function whenLabel(at: number, now: number): string {
  const d = daysUntil(at, now);
  return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days (${fmtDay(at)})`;
}

function Stem({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const isItem = (l: string) => /^\d+[).]\s/.test(l);
  const items = lines.filter(isItem);
  const lead = lines.filter((l) => !isItem(l)).join(' ');
  return (
    <div>
      <h1 className="stem">{lead}</h1>
      {items.length ? (
        <ol className="statements">
          {items.map((l) => {
            const m = l.match(/^(\d+)[).]\s+(.*)$/);
            return <li key={l}><span className="n">{m?.[1]}</span><span>{m?.[2]}</span></li>;
          })}
        </ol>
      ) : null}
    </div>
  );
}

function planFor(progress: Parameters<typeof lessonPlan>[0], scope: SessionScope, now: number, open: (questionId: string) => boolean): Card[] {
  if (scope.kind === 'lesson') return lessonPlan(progress, scope.lessonId ?? '');
  const ids = scope.kind === 'review'
    ? redoOrder(dueReviews(progress, now, { chapterId: scope.chapterId, beatId: scope.beatId }))
    : practiceQuestions(progress, scope.chapterId ?? '', { all: scope.all, open }).slice(0, scope.all ? BANK_SET : undefined);
  return ids.flatMap((id) => {
    const q = questionById(progress.paperId, id);
    return q ? [{ type: scope.kind === 'review' ? 'trap' as const : 'recall' as const, beatId: q.beatId, questionId: id, seconds: q.expectedSeconds, reason: scope.kind }] : [];
  });
}

export function Session({ scope }: { scope: SessionScope }) {
  const access = useAccess();
  if (scope.kind === 'lesson' && !access.lesson(scope.lessonId ?? '')) return <LockedLesson />;
  return <SessionPlan scope={scope} />;
}

function LockedLesson() {
  const to = useTo();
  return (
    <div className="page" style={{ paddingTop: 40 }}>
      <Locked title="This lesson is in the full course" body="The first lesson of every chapter is free. The rest of the course opens with a Paper Pass." />
      <Link href={to()} className="btn-text" style={{ marginTop: 12, display: 'inline-flex' }}>Back to Today</Link>
    </div>
  );
}

function SessionPlan({ scope }: { scope: SessionScope }) {
  const { progress } = useCoach();
  const access = useAccess();
  // The plan is fixed when the session opens; its text is fetched before it starts.
  const [plan] = useState(() => {
    const startedAt = Date.now();
    return { startedAt, queue: planFor(progress, scope, startedAt, access.question) };
  });
  const need = useMemo(() => ({
    beats: plan.queue.map((c) => c.beatId).filter(access.beat),
    questions: plan.queue.flatMap((c) => (c.questionId ? [c.questionId] : [])),
    lessons: scope.lessonId ? [scope.lessonId] : [],
  }), [plan, scope.lessonId, access]);
  return <TextGate need={need} focus>{() => <SessionRun scope={scope} startedAt={plan.startedAt} queue={plan.queue} />}</TextGate>;
}

function SessionRun({ scope, startedAt, queue }: { scope: SessionScope; startedAt: number; queue: Card[] }) {
  const { beatText, chapterTitle, course, lessonById, lessonOfBeat, questionText } = usePaper();
  const to = useTo();
  const access = useAccess();
  const { progress, update, buzz, flush } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [asked] = useState(() => queue.flatMap((c) => (c.questionId ? [c.questionId] : [])));

  const [idx, setIdx] = useState(0);
  const [begun, setBegun] = useState(scope.kind !== 'lesson');
  /** Steps of the current lesson card revealed so far. */
  const [shown, setShown] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [peek, setPeek] = useState(false);
  const [quit, setQuit] = useState(false);
  const [tally, setTally] = useState({ answered: 0, right: 0, learned: 0 });
  const logged = useRef(false);

  // Per-card timing, excluding time with the app hidden.
  const shownAt = useRef(performance.now());
  const hiddenMs = useRef(0);
  const hiddenSince = useRef<number | null>(null);
  const active = useActiveTime();
  const peeked = useRef(false);
  const verdictRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') hiddenSince.current = performance.now();
      else if (hiddenSince.current !== null) {
        hiddenMs.current += performance.now() - hiddenSince.current;
        hiddenSince.current = null;
      }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);

  const card = queue[idx];
  const finished = idx >= queue.length;
  const qt = card?.questionId ? questionText(card.questionId) : undefined;
  const q = card?.questionId ? questionById(progress.paperId, card.questionId) : undefined;
  const bt = card ? beatText(card.beatId) : undefined;
  const chapterId = card ? course.beats.find((b) => b.id === card.beatId)?.chapterId ?? '' : '';
  // In a lesson, its introduction was on the opening screen, so steps start at the topic itself.
  const steps = useMemo(() => (card?.type === 'learn' && bt ? lessonSteps(bt) : []), [card, bt]);
  const where = useMemo(() => {
    if (!card || card.type !== 'learn') return null;
    const l = lessonOfBeat(card.beatId);
    return l ? `Lesson ${l.order} · topic ${l.beatIds.indexOf(card.beatId) + 1} of ${l.beatIds.length}` : null;
  }, [card]);
  const eyebrow = !card ? '' : card.type === 'learn' ? (card.reason === REREAD ? 'Read it again' : 'New topic')
    : scope.kind === 'review' ? 'Review' : scope.kind === 'practice' ? 'Practice' : 'Check';

  // New card: reset timing and state.
  useEffect(() => {
    shownAt.current = performance.now();
    hiddenMs.current = 0;
    peeked.current = false;
    setShown(1);
    setSelected(null);
    setVerdict(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [idx]);

  const logSession = useCallback(() => {
    if (logged.current || (tally.answered === 0 && tally.learned === 0)) return;
    logged.current = true;
    const at = Date.now();
    const log: SessionLog = {
      at: startedAt, seconds: Math.max(1, Math.round(active() / 1000)),
      answered: tally.answered, right: tally.right, learned: tally.learned, kind: scope.kind,
    };
    update((p) => ({
      ...p,
      sessions: [...p.sessions, log],
      state: p.state.sessionDays.includes(dayKey(at)) ? p.state : { ...p.state, sessionDays: [...p.state.sessionDays, dayKey(at)] },
    }));
  }, [tally, startedAt, scope.kind, update, active]);

  useEffect(() => {
    if (finished && queue.length) logSession();
  }, [finished, queue.length, logSession]);

  const next = useCallback(() => {
    if (card?.type === 'learn' && shown < steps.length) {
      setShown((n) => n + 1);
      requestAnimationFrame(() => document.querySelector('.step-new')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
      return;
    }
    if (card?.type === 'learn' && card.reason !== REREAD) setTally((t) => ({ ...t, learned: t.learned + 1 }));
    setIdx((i) => i + 1);
  }, [card, shown, steps.length, reduce]);

  const check = useCallback(() => {
    if (!card || !q || !qt || !selected || verdict) return;
    const now = Date.now();
    const ms = Math.max(300, performance.now() - shownAt.current - hiddenMs.current - (hiddenSince.current !== null ? performance.now() - hiddenSince.current : 0));
    const correct = selected === qt.correct;
    const attempt = { questionId: q.id, correct, ms, at: now, ...(peeked.current ? { assisted: true } : {}), context: CONTEXT[scope.kind] };
    // What this answer does to the question's place in Review.
    const before = baking(progress).find((b) => b.questionId === q.id);
    const after = baking(recordAnswer(progress, attempt)).find((b) => b.questionId === q.id);
    let note: Verdict['note'] = null;
    if (!correct) {
      note = { tone: 'warn', text: before ? 'Back in Review tomorrow.' : `In Review tomorrow, then after ${BAKE_GAPS[1]} and ${BAKE_GAPS[2]} days until it sticks.` };
    } else if (before && !after) {
      note = { tone: 'ok', text: 'Baked in. It leaves Review.' };
    } else if (before && after && after.step > before.step) {
      note = { tone: 'ok', text: `Next in Review ${whenLabel(after.dueAt, now)}.` };
    } else if (before && after) {
      note = { tone: 'plain', text: `Still due in Review ${whenLabel(after.dueAt, now)}.` };
    }
    update((p) => recordAnswer(p, attempt));
    buzz(correct ? 'right' : 'wrong');
    setTally((t) => ({ ...t, answered: t.answered + 1, right: t.right + (correct ? 1 : 0) }));
    setVerdict({ correct, picked: selected, note });
    requestAnimationFrame(() => verdictRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }));
  }, [card, q, qt, selected, verdict, progress, scope.kind, update, buzz, reduce]);

  // Keyboard: A–D / 1–4 choose, Enter checks / continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (peek || quit || !begun || e.metaKey || e.ctrlKey || e.altKey || finished || !card) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        if (card.type === 'learn' || verdict) next();
        else if (selected) check();
        return;
      }
      if (!qt || verdict) return;
      const k = e.key.toLowerCase();
      const label = /^[1-4]$/.test(k) ? 'abcd'[Number(k) - 1] : k;
      if (label && qt.options.some((o) => o.label === label)) { setSelected(label); buzz('tap'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [peek, quit, begun, finished, card, verdict, selected, qt, next, check, buzz]);

  const home = scope.kind === 'review' ? to('/review')
    : to(`/chapters/${scope.kind === 'lesson' ? lessonById(scope.lessonId ?? '')?.chapterId ?? '' : scope.chapterId ?? ''}`);
  const leave = async () => {
    logSession();
    await flush();
    router.push(home);
  };

  const within = card?.type === 'learn' ? (shown / Math.max(1, steps.length)) * 0.9 : verdict ? 0.5 : 0;
  const progressPct = queue.length ? (Math.min(idx + within, queue.length) / queue.length) * 100 : 0;
  const swap = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 } };

  const bar = (
    <div className="focus-bar">
      <button className="bar-exit" onClick={() => (tally.answered > 0 && !finished ? setQuit(true) : void leave())}><X size={20} aria-hidden />Exit</button>
      <div className="meter" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(idx, queue.length)}>
        <motion.i initial={false} animate={{ width: `${finished ? 100 : progressPct}%` }} transition={spring} />
      </div>
      <span className="meter-count">{Math.min(idx + 1, queue.length)} of {queue.length}</span>
      {card && card.type !== 'learn' && !finished && access.beat(card.beatId) ? (
        <button className="icon-btn" aria-label="Open the lesson for this question" onClick={() => { if (!verdict) peeked.current = true; setPeek(true); }}><BookOpen size={21} /></button>
      ) : <span style={{ width: 44 }} />}
    </div>
  );

  if (!queue.length) {
    const [h, b] = scope.kind === 'review' ? ['Nothing due today', 'Wrong answers come back here the day after, then after 3 and 7 days.']
      : scope.kind === 'practice' ? (scope.all ? ['Nothing to practise here', 'This chapter has no questions open to you yet.'] : ['Nothing to practise yet', 'Learn a topic in a lesson and its questions open here.'])
        : ['Nothing to learn here yet', 'This chapter’s lessons are still in production.'];
    return (
      <div className="focus">
        <div className="focus-body" style={{ display: 'grid', gap: 14, paddingTop: 40 }}>
          <h1 className="t-hero">{h}</h1>
          <p className="t-body">{b}</p>
          <Link href={home} className="btn btn-primary" style={{ justifySelf: 'start' }}>Back</Link>
        </div>
      </div>
    );
  }

  if (!begun && scope.lessonId) return <LessonIntro lessonId={scope.lessonId} onStart={() => { setBegun(true); shownAt.current = performance.now(); }} onExit={() => void leave()} />;
  if (finished) return <SessionEnd scope={scope} tally={tally} active={active} asked={asked} home={home} />;

  const isLearn = card!.type === 'learn';
  const nextIsCheck = isLearn && queue[idx + 1]?.type === 'check' && queue[idx + 1]?.beatId === card!.beatId;

  return (
    <div className="focus">
      {bar}
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={idx} className="focus-body" {...swap} transition={ease}>
          <p className="t-label" style={{ marginBottom: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ color: isLearn ? 'var(--act)' : undefined }}>{eyebrow}</span>
            <span aria-hidden>·</span><span>{where ?? chapterTitle(chapterId)}</span>
          </p>
          {isLearn && bt ? (
            <>
              <h1 className="t-hero" style={{ marginBottom: steps.length > 1 ? 10 : 18 }}>{bt.title}</h1>
              {steps.length > 1 ? (
                <div className="step-meter" aria-label={`Step ${shown} of ${steps.length}`}>
                  {steps.map((_, i) => <i key={i} className={i < shown ? 'on' : ''} />)}
                  <span>Step {shown} of {steps.length}</span>
                </div>
              ) : null}
              <StepProse steps={steps} shown={shown} />
              {shown >= steps.length ? <p className="t-small" style={{ marginTop: 18, fontSize: 13 }}>Draft lesson, awaiting review by a certified power engineer.</p> : null}
            </>
          ) : qt ? (
            <>
              <Stem text={qt.stem} />
              {card!.questionId ? <QuestionFigures questionId={card!.questionId} /> : null}
              <div className="opts" role="radiogroup" aria-label="Answers">
                {qt.options.map((o) => {
                  const state = verdict
                    ? o.label === qt.correct ? 'right' : o.label === verdict.picked ? 'wrong' : 'dim'
                    : o.label === selected ? 'sel' : '';
                  return (
                    <motion.button
                      key={o.label} type="button" role="radio" aria-checked={o.label === selected}
                      className={`opt ${state}`} disabled={!!verdict}
                      onClick={() => { setSelected(o.label); buzz('tap'); }}
                      whileTap={verdict || reduce ? undefined : { scale: 0.985 }}
                    >
                      <span className="key" aria-hidden>{o.label}</span>
                      <span>{o.text}</span>
                      <span className="mark" aria-hidden>{state === 'right' ? <Check size={20} strokeWidth={2.6} /> : state === 'wrong' ? <X size={20} strokeWidth={2.6} /> : null}</span>
                      <span className="sr">{state === 'right' ? ' (correct answer)' : state === 'wrong' ? ' (your answer, incorrect)' : ''}</span>
                    </motion.button>
                  );
                })}
              </div>
              <AnimatePresence>
                {verdict ? (
                  <motion.div ref={verdictRef} className="verdict" role="status" aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
                    <h2 className="t-head" style={{ fontSize: 22 }}>
                      {verdict.correct ? <CheckCircle2 className="ok-mark" size={24} aria-hidden /> : <XCircle className="bad-mark" size={24} aria-hidden />}
                      {verdict.correct ? 'Correct' : `Not quite. It’s ${qt.correct.toUpperCase()}.`}
                    </h2>
                    {!verdict.correct && qt.why[verdict.picked] ? <p><b>Why {verdict.picked.toUpperCase()} doesn’t work:</b> {qt.why[verdict.picked]}</p> : null}
                    <p><b>{verdict.correct ? 'Why' : `Why ${qt.correct.toUpperCase()}`}:</b> {qt.explanation}</p>
                    {qt.reference ? <p><b>Code book:</b> {qt.reference}</p> : null}
                    {verdict.note ? <div className="chips"><span className={`chip chip-${verdict.note.tone} chip-wrap`}>{verdict.note.text}</span></div> : null}
                    {card && access.beat(card.beatId) ? (
                      <button type="button" className="btn-text" style={{ justifySelf: 'start', border: 0, padding: 0, minHeight: 32, display: 'inline-flex', gap: 6, alignItems: 'center' }} onClick={() => setPeek(true)}>
                        <BookOpen size={17} /> Show me the lesson
                      </button>
                    ) : null}
                  </motion.div>
                ) : null}
              </AnimatePresence>
              <p className="t-small" style={{ marginTop: 16, fontSize: 13 }}>Draft question, awaiting review by a certified power engineer.</p>
            </>
          ) : null}
        </motion.main>
      </AnimatePresence>

      <div className="focus-dock">
        {isLearn ? (
          <button className="btn btn-primary btn-block" onClick={next}>{shown < steps.length ? 'Continue' : nextIsCheck ? 'Check it' : 'Continue'} <ArrowRight size={19} /></button>
        ) : verdict ? (
          <button className="btn btn-primary btn-block" onClick={next} autoFocus>{idx + 1 >= queue.length ? 'Finish' : 'Continue'} <ArrowRight size={19} /></button>
        ) : (
          <button className="btn btn-primary btn-block" onClick={check} disabled={!selected}>{selected ? 'Check' : 'Choose an answer'}</button>
        )}
      </div>

      {bt ? (
        <Sheet open={peek} onOpenChange={setPeek} label={`Lesson · ${chapterTitle(chapterId)}`} title={bt.title}>
          <Prose beat={bt} />
        </Sheet>
      ) : null}
      <Confirm
        open={quit} onOpenChange={setQuit} title={scope.kind === 'lesson' ? 'Leave the lesson?' : 'Stop here?'}
        body={scope.kind === 'lesson' ? 'Your answers are saved and your place is kept.' : 'Your answers so far are saved.'}
        confirm="Leave" cancel="Keep going" onConfirm={() => void leave()}
      />
    </div>
  );
}

/** The opening of a lesson: what it is, its topics, and your place in it. */
function LessonIntro({ lessonId, onStart, onExit }: { lessonId: string; onStart: () => void; onExit: () => void }) {
  const { beatText, chapterLessons, chapterTitle, lessonById, lessonIntro } = usePaper();
  const { progress } = useCoach();
  const l = lessonById(lessonId);
  if (!l) return null;
  const count = chapterLessons(l.chapterId).length;
  const learned = l.beatIds.filter((id) => progress.state.memory[id]).length;
  const total = l.beatIds.length;
  const nextId = l.beatIds.find((id) => !progress.state.memory[id]) ?? null;
  const done = !nextId;
  return (
    <div className="focus">
      <div className="focus-bar">
        <button className="bar-exit" onClick={onExit}><X size={20} aria-hidden />Exit</button>
        <span style={{ flex: 1 }} />
      </div>
      <main className="focus-body lesson-intro">
        <p className="t-label">{chapterTitle(l.chapterId)} · Lesson {l.order} of {count}</p>
        <h1 className="t-hero">{l.title}</h1>
        <div style={{ display: 'grid', gap: 8 }}>
          <div className="goal-bar"><i className={done ? 'ok' : ''} style={{ width: `${(100 * learned) / Math.max(1, total)}%` }} /></div>
          <p className="t-small">{learned} of {total} topics learned</p>
        </div>
        {done ? (
          <p className="t-body">You’ve learned every topic here. Go through it again to refresh it.</p>
        ) : learned > 0 ? (
          <p className="t-body">Picking up at <b>{beatText(nextId)?.title}</b>.</p>
        ) : lessonIntro(l.id) ? (
          <StepProse steps={[lessonIntro(l.id)!]} shown={1} />
        ) : null}
        <ol className="lesson-topics" aria-label="Topics">
          {l.beatIds.map((id, i) => {
            const isDone = !!progress.state.memory[id];
            return (
              <li key={id} className={isDone ? 'done' : id === nextId ? 'next' : ''}>
                <span className="n num" aria-hidden>{isDone ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                <span>{beatText(id)?.title ?? id}</span>
                <span className="sr">{isDone ? ' (learned)' : id === nextId ? ' (next)' : ''}</span>
              </li>
            );
          })}
        </ol>
      </main>
      <div className="focus-dock">
        <button className="btn btn-primary btn-block" onClick={onStart}>
          {done ? 'Go through it again' : learned > 0 ? 'Resume lesson' : 'Start lesson'} <ArrowRight size={19} />
        </button>
      </div>
    </div>
  );
}

function SessionEnd({ scope, tally, active, asked, home }: { scope: SessionScope; tally: { answered: number; right: number; learned: number }; active: () => number; asked: string[]; home: string }) {
  const { lessonById } = usePaper();
  const to = useTo();
  const { progress } = useCoach();
  const [seconds] = useState(() => Math.max(1, Math.round(active() / 1000)));
  const wrong = tally.answered - tally.right;
  // Review: how many of today's wrong answers are now baked in for good.
  const still = useMemo(() => new Set(baking(progress).map((b) => b.questionId)), [progress]);
  const bakedNow = scope.kind === 'review' ? asked.filter((id) => !still.has(id)).length : 0;
  // Lesson: where it leaves the chapter, and the one next step (next lesson, or the chapter exam).
  const lesson = scope.lessonId ? lessonById(scope.lessonId) ?? null : null;
  const lv = lesson ? lessonViews(progress, lesson.chapterId) : [];
  const thisLesson = lv.find((x) => x.lesson.id === scope.lessonId);
  const nextL = lv.find((x) => x.state !== 'done' && x.lesson.id !== scope.lessonId) ?? null;
  const exam = lesson ? chapterExamInfo(progress, lesson.chapterId) : null;
  const examNext = !nextL && !!exam?.ready && exam.best === null;
  const title = scope.kind === 'review' ? 'Review done' : scope.kind === 'practice' ? 'Practice done'
    : thisLesson?.state === 'done' ? `Lesson ${lesson!.order} complete` : 'Progress saved';
  const stats: [string, string][] = [[minutesLabel(seconds), 'studied'], [`${tally.right}/${tally.answered}`, 'right']];
  if (scope.kind === 'lesson') stats.push([String(tally.learned), tally.learned === 1 ? 'new topic' : 'new topics']);
  if (scope.kind === 'review') stats.push([String(bakedNow), 'baked in']);
  return (
    <div className="focus">
      <main className="focus-body" style={{ display: 'grid', gap: 18, paddingTop: 36 }}>
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }} style={{ width: 64, height: 64, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'var(--ok-wash)', color: 'var(--ok)' }}>
          <Check size={34} strokeWidth={2.6} />
        </motion.div>
        <h1 className="t-hero">{title}</h1>
        {lesson && thisLesson ? (
          <section className="card card-pad" style={{ display: 'grid', gap: 10 }} aria-label="Lesson progress">
            <div className="kv"><span style={{ fontWeight: 700 }}>{lesson.title}</span><span className="num t-small">{thisLesson.learned} of {thisLesson.total} topics</span></div>
            <div className="goal-bar"><motion.i className={thisLesson.state === 'done' ? 'ok' : ''} initial={{ width: 0 }} animate={{ width: `${(100 * thisLesson.learned) / Math.max(1, thisLesson.total)}%` }} transition={{ ...ease, duration: 0.8 }} /></div>
          </section>
        ) : null}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`, gap: 10 }}>
          {stats.map(([v, l]) => (
            <div key={l} className="card" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <span className="num" style={{ font: '600 24px/1 var(--data)' }}>{v}</span>
              <span className="t-small">{l}</span>
            </div>
          ))}
        </div>
        <p className="t-body">
          {wrong
            ? `${wrong === 1 ? 'The one you got wrong is' : `The ${wrong} you got wrong are`} in Review tomorrow.`
            : scope.kind === 'review' ? 'Every one right. Each comes back once more after a longer gap, until it’s baked in.' : 'Nothing wrong, so nothing to review.'}
        </p>
      </main>
      <div className="focus-dock" style={{ display: 'grid', gap: 10 }}>
        {lesson && nextL ? (
          <Link href={to(`/session?lesson=${nextL.lesson.id}`)} className="btn btn-primary btn-block">{nextL.state === 'part' ? 'Resume' : 'Next'}: Lesson {nextL.lesson.order} <ArrowRight size={19} /></Link>
        ) : lesson && examNext ? (
          <Link href={to(`/chapters/${lesson.chapterId}#exam`)} className="btn btn-primary btn-block">Take the chapter exam <ArrowRight size={19} /></Link>
        ) : null}
        <Link href={home} className={`btn ${lesson && (nextL || examNext) ? 'btn-quiet' : 'btn-primary'} btn-block`}>{scope.kind === 'review' ? 'Done' : 'Back to the chapter'}</Link>
      </div>
    </div>
  );
}
