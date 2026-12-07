'use client';
/**
 * A study session: the planner's cards one at a time. Learn → Check, recalls, traps.
 * No confidence tap: certainty is read from answer time against the question's expected
 * time (src/coach/grade.ts). Peeking at the lesson mid-question counts as a slow answer.
 * One primary action per screen, bottom-anchored; keys: A–D or 1–4 to answer, Enter to go on.
 */
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { followUp, planSession } from '@/coach/planner';
import { inferGrade, isConfidentError, TIMING } from '@/coach/grade';
import type { AttemptContext, Card, Question } from '@/coach/types';
import { PILOT_PLAN, beatText, chapterTitle, beatChapter, course, questionText } from '../content';
import { dayKey, recordAnswer, useLearner, type Saved } from '../store';
import { LessonBody } from './lesson-body';

const EYEBROW: Record<Card['type'], string> = {
  learn: 'Learn', check: 'Check', recall: 'Recall', trap: 'Clear a trap', lookup: 'Code book', exam: 'Exam practice',
};
const CONTEXT: Record<Card['type'], AttemptContext> = {
  learn: 'check', check: 'check', recall: 'recall', trap: 'trap', lookup: 'recall', exam: 'exam-card',
};
const RETRY_REASON = 'retry after a miss'; // set by followUp() in src/coach/planner.ts
const qById = new Map(course.questions.map((q) => [q.id, q]));

/** Stem: the question in bold; numbered statements (multi-select) as a plain list. */
function Stem({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const items = lines.filter((l) => /^\d+[).]\s/.test(l));
  const lead = lines.filter((l) => !/^\d+[).]\s/.test(l)).join(' ');
  return (
    <div className="cr-stem-wrap">
      <p className="cr-stem">{lead}</p>
      {items.length ? (
        <ol className="cr-statements">
          {items.map((l) => {
            const m = l.match(/^(\d+)[).]\s+(.*)$/);
            return <li key={l}><span className="n">{m?.[1]}</span>{m?.[2]}</li>;
          })}
        </ol>
      ) : null}
    </div>
  );
}

interface Result { idx: number; picked: string; correct: boolean; chips: { tone: 'ok' | 'warn' | 'plain'; text: string }[] }

export function Session() {
  const { saved, update } = useLearner();
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [answered, setResult] = useState<Result | null>(null);
  const [sheet, setSheet] = useState(false);
  const [tally, setTally] = useState({ answered: 0, right: 0, learned: 0 });
  const shownAt = useRef(0);
  const peeked = useRef(false);
  const used = useRef(new Set<string>());
  const retries = useRef(0);
  const planned = useRef(0);
  const savedRef = useRef<Saved | null>(null);
  savedRef.current = saved;

  // Plan once, when the learner's state first loads.
  useEffect(() => {
    if (saved && !queue) {
      const cards = planSession(course, saved.state, Date.now(), PILOT_PLAN).cards;
      planned.current = cards.length;
      setQueue(cards);
    }
  }, [saved, queue]);

  const card = queue?.[idx];
  // Feedback belongs to one card position: never show the last card's result on the next.
  const result = answered?.idx === idx ? answered : null;
  const finished = queue !== null && idx >= queue.length;

  useEffect(() => {
    shownAt.current = performance.now();
    peeked.current = false;
    setResult(null);
    setSheet(false);
    if (card?.questionId) used.current.add(card.questionId);
    window.scrollTo({ top: 0 });
  }, [idx, card?.questionId]);

  useEffect(() => {
    if (finished) update((s) => (s.state.sessionDays.includes(dayKey(Date.now())) ? s : { ...s, state: { ...s.state, sessionDays: [...s.state.sessionDays, dayKey(Date.now())] } }));
  }, [finished, update]);

  const next = useCallback(() => setIdx((i) => i + 1), []);

  const answer = useCallback(
    (label: string) => {
      if (!card?.questionId || result || !savedRef.current) return;
      const q = qById.get(card.questionId) as Question;
      const qt = questionText(q.id);
      if (!qt) return;
      const now = Date.now();
      let ms = performance.now() - shownAt.current;
      if (peeked.current) ms = Math.max(ms, q.expectedSeconds * 1000 * (TIMING.SLOW + 0.01));
      const correct = label === qt.correct;
      const seenBefore = !!savedRef.current.state.exposure[q.id];
      const gin = { correct, ms, expectedSeconds: q.expectedSeconds, seenBefore };
      const grade = inferGrade(gin);
      const confidentMiss = isConfidentError(gin);
      const chips: Result['chips'] = [];
      if (!correct) {
        // One retry per miss, never a retry of a retry, and at most ~a fifth of the session:
        // a hard day shouldn't turn a 30-minute session into an hour.
        const canRetry = card.reason !== RETRY_REASON && retries.current < Math.max(3, Math.round(planned.current * 0.2));
        const retry = canRetry ? followUp(course, savedRef.current.state, card, false, now, used.current) : null;
        if (retry) retries.current++;
        if (retry) {
          setQueue((qq) => {
            if (!qq) return qq;
            const at = Math.min(qq.length, idx + 4);
            return [...qq.slice(0, at), retry, ...qq.slice(at)];
          });
          if (retry.questionId) used.current.add(retry.questionId);
          chips.push({ tone: 'warn', text: '↻ Again later this session' });
        }
        chips.push({ tone: 'warn', text: confidentMiss ? 'Back tomorrow · you answered fast and sure' : 'Back in 2 days' });
      } else if (peeked.current) {
        chips.push({ tone: 'plain', text: 'You checked the lesson, so it comes back sooner' });
      } else if (grade === 2) {
        chips.push({ tone: 'plain', text: 'Right, but slow · it comes back sooner' });
      } else if (grade === 4) {
        chips.push({ tone: 'ok', text: 'Fast and right' });
      }
      update((s) => recordAnswer(s, q, { questionId: q.id, correct, ms, at: now, context: CONTEXT[card.type] }));
      setTally((t) => ({ answered: t.answered + 1, right: t.right + (correct ? 1 : 0), learned: t.learned + (card.type === 'check' && correct ? 1 : 0) }));
      setResult({ idx, picked: label, correct, chips });
    },
    [card, result, idx, update],
  );

  // Keyboard: A–D / 1–4 answer; Enter goes on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet && e.key === 'Escape') { setSheet(false); return; }
      if (!card || sheet || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (card.type === 'learn' || result) {
        if (e.key === 'Enter') { e.preventDefault(); next(); }
        return;
      }
      const qt = card.questionId ? questionText(card.questionId) : undefined;
      const k = e.key.toLowerCase();
      const label = /^[1-4]$/.test(k) ? ('abcd'[Number(k) - 1] ?? k) : k;
      if (qt?.options.some((o) => o.label === label)) answer(label);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, result, sheet, answer, next]);

  const ticks = useMemo(() => queue?.map((_, i) => (i < idx ? 'done' : i === idx ? 'now' : '')) ?? [], [queue, idx]);

  if (!queue) return <div className="cr-frame" aria-busy="true" />;

  const bar = (
    <div className="cr-sbar">
      <Link href="/coach" className="close" aria-label="End session and go back to progress">×</Link>
      <div className="cr-ticks" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(idx, queue.length)} aria-label="Session progress">
        {ticks.map((t, i) => <i key={i} className={t} />)}
      </div>
      <span className="count">{Math.min(idx + 1, queue.length)}/{queue.length}</span>
    </div>
  );

  if (finished) {
    return (
      <div className="cr-frame">
        {bar}
        <main className="cr-main cr-done cr-enter">
          <div className="cr-eyebrow">Session complete</div>
          <h1 className="cr-h1">{tally.answered === 0 ? 'Nothing was due' : 'Logged.'}</h1>
          <div className="cr-tally">
            <div><div className="v">{tally.answered}</div><div className="l">answered</div></div>
            <div><div className="v">{tally.right}</div><div className="l">right first time</div></div>
            <div><div className="v">{tally.learned}</div><div className="l">new topics learned</div></div>
          </div>
          <p className="cr-muted">
            Misses come back on their own: the fast, sure ones tomorrow, the rest in two days. Topics you got right are spaced
            out further each time you recall them.
          </p>
        </main>
        <div className="cr-dock"><Link href="/coach" className="cr-btn primary">Back to progress</Link></div>
      </div>
    );
  }

  const bt = card ? beatText(card.beatId) : undefined;
  const chapter = card ? chapterTitle(beatChapter(card.beatId)) : '';
  if (!card || !bt) return null;

  if (card.type === 'learn') {
    return (
      <div className="cr-frame wide">
        {bar}
        <main className="cr-main cr-learn cr-enter" key={idx}>
          <div className="cr-eyebrow">Learn · {chapter}</div>
          <h1 className="cr-h1">{bt.title}</h1>
          <LessonBody beat={bt} />
          <p className="cr-draft">Draft lesson, not yet verified · 3A2 book pages {bt.pages.replace('-', '–')}</p>
        </main>
        <div className="cr-dock" style={{ maxWidth: 720, margin: '0 auto', width: '100%' }}>
          <button className="cr-btn primary" onClick={next}>Check it</button>
        </div>
      </div>
    );
  }

  const qt = card.questionId ? questionText(card.questionId) : undefined;
  if (!qt) return null;
  const correctLabel = qt.correct;
  const correctText = qt.options.find((o) => o.label === correctLabel)?.text ?? '';

  return (
    <div className="cr-frame wide">
      {bar}
      <div className="cr-split">
        <aside className="lesson-col" aria-label="Lesson for this question">
          <div className="cr-eyebrow">Lesson · {chapter}</div>
          <h2 className="cr-h1" style={{ fontSize: 28 }}>{bt.title}</h2>
          <LessonBody beat={bt} showIntro={false} />
        </aside>
        <div className="q-col">
          <main className="cr-main cr-enter" key={idx} style={{ padding: 0 }}>
            <div className="cr-eyebrow">{EYEBROW[card.type]} · {chapter}</div>
            <Stem text={qt.stem} />
            <div className="cr-opts" role="group" aria-label="Answer options">
              {qt.options.map((o) => {
                const state = !result ? '' : o.label === correctLabel ? 'right' : o.label === result.picked ? 'wrong' : 'dim';
                return (
                  <button key={o.label} className={`cr-opt ${state}`} disabled={!!result} onClick={() => answer(o.label)} aria-label={`${o.label.toUpperCase()}: ${o.text}${state === 'right' ? ' (correct answer)' : state === 'wrong' ? ' (your answer, wrong)' : ''}`}>
                    <span className="k" aria-hidden>{o.label}</span>
                    <span>{o.text}</span>
                  </button>
                );
              })}
            </div>
            {result ? (
              <div className="cr-fb cr-enter" role="status" aria-live="polite">
                <h2 className="cr-h2">{result.correct ? 'Right.' : `The answer is ${correctLabel.toUpperCase()}`}</h2>
                {!result.correct && qt.why[result.picked] ? (
                  <p><b>Why {result.picked.toUpperCase()} fails:</b> {qt.why[result.picked]}</p>
                ) : null}
                <p><b>{result.correct ? 'Why' : `Why ${correctLabel.toUpperCase()}`}:</b> {qt.explanation}</p>
                {qt.reference ? <p><b>Code book:</b> {qt.reference}</p> : null}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {result.chips.map((c) => <span key={c.text} className={`cr-chip ${c.tone}`}>{c.text}</span>)}
                </div>
                <span className="sr-only">Correct answer: {correctText}</span>
              </div>
            ) : null}
            <p className="cr-draft">Draft question, not yet verified</p>
          </main>
          <div className="cr-dock">
            <button className="cr-btn ghost lesson-btn" onClick={() => { if (!result) peeked.current = true; setSheet(true); }}>Lesson</button>
            <button className="cr-btn primary" onClick={next} disabled={!result}>{result ? 'Next' : 'Pick an answer'}</button>
          </div>
        </div>
      </div>

      {sheet ? (
        <>
          <div className="cr-sheet-scrim" onClick={() => setSheet(false)} aria-hidden />
          <div className="cr-sheet" role="dialog" aria-modal="true" aria-label={`Lesson: ${bt.title}`}>
            <div className="grip" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="cr-eyebrow">Lesson · {chapter}</div>
              <button className="cr-link" onClick={() => setSheet(false)} autoFocus>Close</button>
            </div>
            <h2 className="cr-h1" style={{ fontSize: 26 }}>{bt.title}</h2>
            <LessonBody beat={bt} showIntro={false} />
          </div>
        </>
      ) : null}
    </div>
  );
}
