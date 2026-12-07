'use client';
/**
 * A study session: daily, a lesson, guided learning of one topic, or redoing misses.
 *
 * - A lesson opens on its introduction and your place in it, then teaches topic by topic.
 * - Each topic is taught in short steps revealed one at a time, then checked straight away.
 * - Pick an answer, then Check (no accidental commits on a phone).
 * - No confidence tap. Every topic sits on the review ladder (1 day → 3 → 7 → 14 → 30 → 60 →
 *   120); a right answer after the gap moves it up one step, a miss sends it back to tomorrow,
 *   and a right answer that was slow for this learner, or given after peeking at the lesson,
 *   repeats the same gap. Time with the app in the background doesn't count.
 * - A miss gets one retry later in the session (never a retry of a retry; capped).
 * - The end shows what moved: chapters before → after, and what tomorrow holds.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, CheckCircle2, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isConfidentError } from '@/coach/grade';
import { followUp } from '@/coach/planner';
import type { AttemptContext, Card } from '@/coach/types';
import { beatText, chapterLessons, chapterTitle, course, lessonById, lessonOfBeat, questionText } from '../content';
import {
  REREAD, beatDueAt, cardContext, chapterExamInfo, chapterViews, dayKey, daysUntil, fmtDay, learnPlan, lessonPlan, lessonViews, minutesLabel, questionById, recordAnswer,
  misses, redoOrder, todayPlan, tomorrowPlan, type ChapterView, type SessionLog,
} from '../model';
import { useActiveTime } from '../active-time';
import { useCoach } from '../provider';
import { Prose, QuestionFigures, StepProse, lessonSteps } from '../prose';
import { Confirm, LadderMeter, Sheet, ease, rungName, spring } from '../ui';

const RETRY = 'retry after a miss'; // the reason followUp() sets (src/coach/planner.ts)
const CONTEXT: Record<Card['type'], AttemptContext> = { learn: 'check', check: 'check', recall: 'recall', trap: 'trap', lookup: 'recall', exam: 'exam-card' };

/**
 * daily: today's plan · lesson: one lesson of a chapter · learn: guided learning of a chapter or
 * topic · review: redo misses (all, a chapter's, a topic's, or one exam's).
 */
export interface SessionScope { kind: 'daily' | 'review' | 'learn' | 'lesson'; chapterId?: string; beatId?: string; examId?: string; lessonId?: string }

interface Verdict { correct: boolean; picked: string; chips: { tone: 'ok' | 'warn' | 'plain'; text: string }[]; step: number | null }

/** "tomorrow" / "in 3 days (Thu, Dec 10)" */
function whenLabel(at: number | null, now: number): string {
  if (at === null) return '';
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

export function Session({ scope }: { scope: SessionScope }) {
  const { progress, update, buzz, flush } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [startedAt] = useState(() => Date.now());

  // ---- the queue, planned once
  const [queue, setQueue] = useState<Card[]>(() => {
    if (scope.kind === 'daily') return todayPlan(progress, startedAt).cards;
    if (scope.kind === 'learn') return learnPlan(progress, { chapterId: scope.chapterId, beatId: scope.beatId }, startedAt);
    if (scope.kind === 'lesson') return lessonPlan(progress, scope.lessonId ?? '', startedAt);
    // Review = redo misses: all of them, one chapter's or one topic's, or one exam's.
    const missedNow = misses(progress, { chapterId: scope.chapterId, beatId: scope.beatId });
    let list = missedNow;
    if (scope.examId) {
      const e = progress.exams.find((x) => x.id === scope.examId);
      const inExam = new Set(e?.questionIds ?? []);
      list = missedNow.filter((m) => inExam.has(m.questionId));
    }
    return redoOrder(list).flatMap((id) => {
      const q = questionById(id);
      return q ? [{ type: 'trap' as const, beatId: q.beatId, questionId: id, seconds: q.expectedSeconds, reason: 'review: missed' }] : [];
    });
  });
  const [redo] = useState(() => queue.flatMap((c) => (c.questionId ? [c.questionId] : [])));
  const planned = useRef(queue.length);
  const [before] = useState<ChapterView[]>(() => chapterViews(progress, startedAt));

  const [idx, setIdx] = useState(0);
  const [begun, setBegun] = useState(scope.kind !== 'lesson');
  /** Steps of the current lesson card revealed so far. */
  const [shown, setShown] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [lesson, setLesson] = useState(false);
  const [quit, setQuit] = useState(false);
  const [tally, setTally] = useState({ answered: 0, right: 0, learned: 0 });
  const logged = useRef(false);

  // ---- timing: per card, excluding time with the app hidden
  const shownAt = useRef(performance.now());
  const hiddenMs = useRef(0);
  const hiddenSince = useRef<number | null>(null);
  const active = useActiveTime();
  const peeked = useRef(false);
  const retries = useRef(0);
  const used = useRef(new Set<string>(queue.flatMap((c) => (c.questionId ? [c.questionId] : []))));
  const verdictRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') hiddenSince.current = performance.now();
      else if (hiddenSince.current !== null) {
        const d = performance.now() - hiddenSince.current;
        hiddenMs.current += d;
        hiddenSince.current = null;
      }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);

  const card = queue[idx];
  const finished = idx >= queue.length;
  const qt = card?.questionId ? questionText(card.questionId) : undefined;
  const q = card?.questionId ? questionById(card.questionId) : undefined;
  const bt = card ? beatText(card.beatId) : undefined;
  const chapterId = card ? course.beats.find((b) => b.id === card.beatId)?.chapterId ?? '' : '';
  const ctx = useMemo(() => (card ? cardContext(progress, card, startedAt) : null), [card, progress, startedAt]);
  // A lesson card is taught in steps; in a lesson, its section's introduction was on the opening screen.
  const steps = useMemo(
    () => (card?.type === 'learn' && bt ? lessonSteps(bt, scope.kind !== 'lesson' && card.reason !== REREAD) : []),
    [card, bt, scope.kind],
  );
  const where = useMemo(() => {
    if (!card || card.type !== 'learn') return null;
    const l = lessonOfBeat(card.beatId);
    return l ? `Lesson ${l.order} · topic ${l.beatIds.indexOf(card.beatId) + 1} of ${l.beatIds.length}` : null;
  }, [card]);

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
    let ms = performance.now() - shownAt.current - hiddenMs.current - (hiddenSince.current !== null ? performance.now() - hiddenSince.current : 0);
    ms = Math.max(300, ms);
    const correct = selected === qt.correct;
    const assisted = peeked.current;
    const gin = { correct, ms, expectedSeconds: q.expectedSeconds, seenBefore: !!progress.state.exposure[q.id] };
    const attempt = {
      questionId: q.id, correct, ms, at: now, ...(assisted ? { assisted: true } : {}),
      context: scope.kind === 'review' ? 'review' as const : CONTEXT[card.type],
    };
    const before = progress.state.memory[q.beatId];
    const preview = recordAnswer(progress, attempt);
    const after = preview.state.memory[q.beatId];
    const due = beatDueAt(preview, q.beatId);
    const chips: Verdict['chips'] = [];
    if (!correct) {
      const canRetry = card.reason !== RETRY && retries.current < Math.max(3, Math.round(planned.current * 0.2));
      const retry = canRetry ? followUp(course, preview.state, card, false, now, used.current) : null;
      if (retry) {
        retries.current++;
        if (retry.questionId) used.current.add(retry.questionId);
        setQueue((qq) => {
          const at = Math.min(qq.length, idx + 4);
          return [...qq.slice(0, at), retry, ...qq.slice(at)];
        });
        chips.push({ tone: 'warn', text: 'Comes back later this session' });
      }
      chips.push({ tone: 'warn', text: isConfidentError(gin) ? 'Back tomorrow, first thing: you answered quickly and sure' : 'Back tomorrow: a miss always restarts the topic at one day' });
    } else if (!before) {
      chips.push({ tone: 'plain', text: 'Next recall tomorrow: right after the lesson is short-term memory, so the first gap is always one day' });
    } else if (after && after.last === before.last) {
      chips.push({ tone: 'plain', text: `Early review: the schedule stays. Next recall ${whenLabel(due, now)}` });
    } else if (after && after.step > before.step) {
      chips.push({ tone: 'ok', text: `Up a step: next recall ${whenLabel(due, now)}` });
    } else if (after) {
      chips.push({ tone: 'plain', text: `${assisted ? 'You checked the lesson first' : 'Right, but slower than your usual pace'}: same ${rungName(after.step)} gap again, next recall ${whenLabel(due, now)}` });
    }
    update((p) => recordAnswer(p, attempt));
    buzz(correct ? 'right' : 'wrong');
    setTally((t) => ({ answered: t.answered + 1, right: t.right + (correct && card.reason !== RETRY ? 1 : 0), learned: t.learned }));
    setVerdict({ correct, picked: selected, chips, step: after?.step ?? null });
    requestAnimationFrame(() => verdictRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }));
  }, [card, q, qt, selected, verdict, progress, scope.kind, update, buzz, idx, reduce]);

  // Keyboard: A–D / 1–4 choose, Enter checks / continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lesson || quit || !begun || e.metaKey || e.ctrlKey || e.altKey || finished || !card) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter') {
        if ((e.target as HTMLElement | null)?.tagName === 'BUTTON' || (e.target as HTMLElement | null)?.tagName === 'A') return;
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
  }, [lesson, quit, begun, finished, card, verdict, selected, qt, next, check, buzz]);

  const leave = async () => {
    logSession();
    await flush();
    const ch = scope.lessonId ? lessonById(scope.lessonId)?.chapterId : null;
    router.push(scope.kind === 'review' ? '/coach/review' : ch ? `/coach/chapters/${ch}` : '/coach');
  };

  const within = card?.type === 'learn' ? (shown / Math.max(1, steps.length)) * 0.9 : verdict ? 0.5 : 0;
  const progressPct = queue.length ? (Math.min(idx + within, queue.length) / queue.length) * 100 : 0;
  const swap = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 } };

  const bar = (
    <div className="focus-bar">
      <button className="bar-exit" onClick={() => (tally.answered > 0 && !finished ? setQuit(true) : void leave())}><X size={20} aria-hidden />Exit</button>
      <div className="meter" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(idx, queue.length)}>
        <motion.i initial={false} animate={{ width: `${finished ? 100 : progressPct}%` }} transition={spring} />
      </div>
      <span className="meter-count">{Math.min(idx + 1, queue.length)} of {queue.length}</span>
      {card && card.type !== 'learn' && !finished ? (
        <button className="icon-btn" aria-label="Open the lesson for this question" onClick={() => { if (!verdict) peeked.current = true; setLesson(true); }}><BookOpen size={21} /></button>
      ) : <span style={{ width: 44 }} />}
    </div>
  );

  if (!queue.length) {
    return (
      <div className="focus">
        {bar}
        <div className="focus-body" style={{ display: 'grid', gap: 14, paddingTop: 40 }}>
          <h1 className="t-hero">{scope.kind === 'learn' || scope.kind === 'lesson' ? 'Nothing to learn here yet' : scope.kind === 'review' ? 'No misses to redo' : 'Nothing due right now'}</h1>
          <p className="t-body">{scope.kind === 'daily' ? 'Everything you’ve learned is holding. Topics come back as they near fading.' : scope.kind === 'learn' ? 'This chapter’s lessons are still in production.' : 'Your last answer to every one of these was right.'}</p>
          <Link href={scope.kind === 'review' ? '/coach/review' : '/coach'} className="btn btn-primary" style={{ justifySelf: 'start' }}>{scope.kind === 'review' ? 'Back to Review' : 'Back to Today'}</Link>
        </div>
      </div>
    );
  }

  if (!begun && scope.lessonId) return <LessonIntro lessonId={scope.lessonId} queue={queue} onStart={() => { setBegun(true); shownAt.current = performance.now(); }} onExit={() => void leave()} />;
  if (finished) return <SessionEnd before={before} tally={tally} active={active} kind={scope.kind} redo={redo} lessonId={scope.lessonId} />;

  const isLearn = card!.type === 'learn';
  const nextIsCheck = isLearn && queue[idx + 1]?.type === 'check' && queue[idx + 1]?.beatId === card!.beatId;

  return (
    <div className="focus">
      {bar}
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={idx} className="focus-body" {...swap} transition={ease}>
          <p className="t-label" style={{ marginBottom: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ color: card!.type === 'trap' ? 'var(--warn)' : isLearn ? 'var(--act)' : undefined }}>{ctx?.eyebrow}</span>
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
              <StepProse steps={steps} shown={shown} introFirst={scope.kind !== 'lesson' && !!bt.intro && card!.reason !== REREAD} />
              {shown >= steps.length ? <p className="t-small" style={{ marginTop: 18, fontSize: 13 }}>Draft lesson, awaiting review by a certified power engineer.</p> : null}
            </>
          ) : qt ? (
            <>
              {ctx?.detail ? <p className="t-small" style={{ marginTop: -4, marginBottom: 12 }}>{ctx.detail}</p> : null}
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
                    <div className="chips">
                      {verdict.chips.map((c) => <span key={c.text} className={`chip chip-${c.tone} chip-wrap`}>{c.text}</span>)}
                    </div>
                    <LadderMeter step={verdict.step} />
                    <button type="button" className="btn-text" style={{ justifySelf: 'start', border: 0, padding: 0, minHeight: 32, display: 'inline-flex', gap: 6, alignItems: 'center' }} onClick={() => setLesson(true)}>
                      <BookOpen size={17} /> Show me the lesson
                    </button>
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
        <Sheet open={lesson} onOpenChange={setLesson} label={`Lesson · ${chapterTitle(chapterId)}`} title={bt.title}>
          <Prose beat={bt} />
        </Sheet>
      ) : null}
      <Confirm
        open={quit} onOpenChange={setQuit} title="End this session?"
        body="Your answers so far are saved. Anything left is planned into your next session."
        confirm="End session" cancel="Keep going" onConfirm={() => void leave()}
      />
    </div>
  );
}

/** The opening of a lesson: what it covers, where you are in it, what this sitting holds. */
function LessonIntro({ lessonId, queue, onStart, onExit }: { lessonId: string; queue: Card[]; onStart: () => void; onExit: () => void }) {
  const { progress } = useCoach();
  const l = lessonById(lessonId);
  if (!l) return null;
  const count = chapterLessons(l.chapterId).length;
  const learned = l.beatIds.filter((id) => progress.state.memory[id]).length;
  const total = l.beatIds.length;
  const teach = queue.filter((c) => c.type === 'learn').length;
  const warm = queue.filter((c) => c.reason === 'warm-up').length;
  const mixed = queue.filter((c) => c.reason === 'mixed in').length;
  const again = !teach && !warm;
  const nextId = l.beatIds.find((id) => !progress.state.memory[id]) ?? null;
  const resuming = learned > 0 && !!nextId;
  const mins = minutesLabel(queue.reduce((n, c) => n + c.seconds, 0) * 1.15);
  const plan = [
    warm ? `Warm-up: recall ${warm === 1 ? 'a topic' : `${warm} topics`} you learned before` : '',
    teach ? `${teach} topic${teach === 1 ? '' : 's'}, each taught in short steps, then a question on it straight away` : '',
    mixed ? `Every third topic, an earlier one comes back mixed in (${mixed} in all)` : '',
    again ? `Recall each of its ${total} topics, weakest first` : '',
    'Miss one and it comes back later in the lesson, and again tomorrow',
  ].filter(Boolean);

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
          <div className="goal-bar"><i className={learned === total ? 'ok' : ''} style={{ width: `${(100 * learned) / Math.max(1, total)}%` }} /></div>
          <p className="t-small">{learned === 0 ? `${total} topics` : `${learned} of ${total} topics learned`} · pages {l.pages.split('-').map(Number).join('–')}</p>
        </div>
        {resuming && nextId ? (
          <p className="t-body">Picking up where you left off, at <b>{beatText(nextId)?.title}</b>.</p>
        ) : !learned && l.intro ? (
          <StepProse steps={[l.intro]} shown={1} />
        ) : null}
        <section className="card card-pad" style={{ display: 'grid', gap: 10 }} aria-labelledby="sitting-h">
          <h2 className="t-label" id="sitting-h">This sitting · about {mins}</h2>
          <ul className="sitting">{plan.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="t-small">Stop whenever you like. Your place is kept.</p>
        </section>
        <section aria-labelledby="topics-h" style={{ display: 'grid', gap: 8 }}>
          <h2 className="t-label" id="topics-h">Topics</h2>
          <ol className="lesson-topics">
            {l.beatIds.map((id, i) => {
              const done = !!progress.state.memory[id];
              return (
                <li key={id} className={done ? 'done' : id === nextId ? 'next' : ''}>
                  <span className="n num" aria-hidden>{done ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                  <span>{beatText(id)?.title ?? id}</span>
                  <span className="sr">{done ? ' (learned)' : id === nextId ? ' (next)' : ''}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
      <div className="focus-dock">
        <button className="btn btn-primary btn-block" onClick={onStart} disabled={!queue.length}>
          {again ? 'Go through it again' : resuming ? 'Resume lesson' : 'Start lesson'} <ArrowRight size={19} />
        </button>
      </div>
    </div>
  );
}

function SessionEnd({ before, tally, active, kind, redo, lessonId }: { before: ChapterView[]; tally: { answered: number; right: number; learned: number }; active: () => number; kind: SessionScope['kind']; redo: string[]; lessonId?: string }) {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const after = useMemo(() => chapterViews(progress, now), [progress, now]);
  const tomorrow = useMemo(() => tomorrowPlan(progress, now), [progress, now]);
  const changed = after.filter((a) => {
    const b = before.find((x) => x.id === a.id);
    return b && (b.pct !== a.pct || b.beats.new !== a.beats.new);
  });
  const [seconds] = useState(() => Math.max(1, Math.round(active() / 1000)));
  // A redo: how many of the misses it set out with are now answered right.
  const stillMissed = useMemo(() => new Set(misses(progress).map((m) => m.questionId)), [progress]);
  const cleared = redo.filter((id) => !stillMissed.has(id)).length;
  const left = stillMissed.size;
  // A lesson: where it leaves the chapter, and the one next step (next lesson, or the chapter exam).
  const lesson = lessonId ? lessonById(lessonId) ?? null : null;
  const lv = lesson ? lessonViews(progress, lesson.chapterId, now) : [];
  const thisLesson = lv.find((x) => x.lesson.id === lessonId);
  const nextLesson = lv.find((x) => x.state !== 'done' && x.lesson.id !== lessonId) ?? null;
  const exam = lesson ? chapterExamInfo(progress, lesson.chapterId) : null;
  const home = lesson ? `/coach/chapters/${lesson.chapterId}` : kind === 'review' ? '/coach/review' : '/coach';
  const title = kind === 'review' ? (cleared === redo.length ? 'All cleared' : 'Redo complete')
    : lesson ? (thisLesson?.state === 'done' ? `Lesson ${lesson.order} complete` : 'Progress saved') : 'Session complete';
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
            <p className="t-small">Each topic comes back for recall tomorrow, then after 3 days, a week and longer, in your daily sessions.</p>
          </section>
        ) : null}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          {(kind === 'review' ? [
            [`${cleared}/${redo.length}`, 'misses cleared'],
            [String(left), left === 1 ? 'miss left to redo' : 'misses left to redo'],
            [minutesLabel(seconds), 'studied'],
          ] : [
            [minutesLabel(seconds), 'studied'],
            [`${tally.right}/${tally.answered}`, 'right first time'],
            [String(tally.learned), tally.learned === 1 ? 'new topic' : 'new topics'],
          ]).map(([v, l]) => (
            <div key={l} className="card" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <span className="num" style={{ font: '600 24px/1 var(--data)' }}>{v}</span>
              <span className="t-small">{l}</span>
            </div>
          ))}
        </div>
        {!lesson && changed.length ? (
          <section className="card card-pad" style={{ display: 'grid', gap: 14 }} aria-labelledby="moved-h">
            <h2 className="t-label" id="moved-h">What moved</h2>
            {changed.map((a) => {
              const b = before.find((x) => x.id === a.id)!;
              const startedNow = b.beats.new - a.beats.new;
              return (
                <div key={a.id} style={{ display: 'grid', gap: 8 }}>
                  <div className="kv"><span style={{ fontWeight: 700 }}>{a.title}</span><span className="num t-small">{b.pct}% → <b className="t-ink">{a.pct}%</b> locked in</span></div>
                  <div className="stackbar">
                    <motion.i className="s-durable" initial={{ width: `${(100 * b.beats.durable) / Math.max(1, b.total)}%` }} animate={{ width: `${(100 * a.beats.durable) / Math.max(1, a.total)}%` }} transition={{ ...ease, duration: 0.8, delay: 0.2 }} />
                    <motion.i className="s-learning" initial={{ width: `${(100 * (b.beats.learning + b.beats.shaky)) / Math.max(1, b.total)}%` }} animate={{ width: `${(100 * (a.beats.learning + a.beats.shaky)) / Math.max(1, a.total)}%` }} transition={{ ...ease, duration: 0.8, delay: 0.2 }} />
                  </div>
                  <p className="t-small">{startedNow > 0 ? `${startedNow} topic${startedNow === 1 ? '' : 's'} started. ` : ''}New topics turn green after a few spaced recalls, not on day one.</p>
                </div>
              );
            })}
          </section>
        ) : null}
        <section className="well" style={{ padding: 16, display: 'grid', gap: 4 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>Tomorrow</p>
          <p className="t-small" style={{ fontSize: 15.5 }}>
            {tomorrow.cards.length ? `About ${minutesLabel(tomorrow.seconds)}: ${[tomorrow.traps ? `${tomorrow.traps} missed to clear` : '', tomorrow.recalls ? `${tomorrow.recalls} to recall` : '', tomorrow.newBeats ? `${tomorrow.newBeats} new` : ''].filter(Boolean).join(', ')}.` : 'Nothing due yet.'}
            {tomorrow.traps ? ' Misses come first, while the reason is fresh.' : ''}
          </p>
        </section>
      </main>
      <div className="focus-dock" style={{ display: 'grid', gap: 10 }}>
        {lesson && nextLesson ? (
          <Link href={`/coach/session?lesson=${nextLesson.lesson.id}`} className="btn btn-primary btn-block">{nextLesson.state === 'part' ? 'Resume' : 'Next'}: Lesson {nextLesson.lesson.order} <ArrowRight size={19} /></Link>
        ) : lesson && exam?.ready && exam.best === null ? (
          <Link href={`/coach/chapters/${lesson.chapterId}#exam`} className="btn btn-primary btn-block">Take the chapter exam <ArrowRight size={19} /></Link>
        ) : null}
        <Link href={home} className={`btn ${lesson && (nextLesson || (exam?.ready && exam.best === null)) ? 'btn-quiet' : 'btn-primary'} btn-block`}>{lesson ? 'Back to the chapter' : 'Done'}</Link>
      </div>
    </div>
  );
}
