'use client';
/**
 * Today: the whole paper at a glance (an annunciator panel, one window per chapter),
 * what's durable for exam day, the week, and the one thing to do next.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DAY_MS } from '@/coach/fsrs';
import { planSession } from '@/coach/planner';
import { progressByChapter } from '@/coach/progress';
import { PILOT_PLAN, chaptersWithContent, course } from '../content';
import { dayKey, useLearner } from '../store';

const fmtDate = (at: number) => new Date(at).toLocaleDateString('en-CA', { day: 'numeric', month: 'short' });
const toInput = (at: number) => dayKey(at);
const fromInput = (v: string) => {
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y ?? 2027, (m ?? 1) - 1, d ?? 1, 9).getTime();
};
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function Today() {
  const { saved, update, reset } = useLearner();
  const [now] = useState(() => Date.now());

  const view = useMemo(() => {
    if (!saved) return null;
    const { state } = saved;
    const chapters = progressByChapter(course, state, now);
    const plan = planSession(course, state, now, PILOT_PLAN);
    const traps = new Map<string, number>();
    for (const t of state.traps) {
      const ch = course.beats.find((b) => b.id === t.beatId)?.chapterId;
      if (ch) traps.set(ch, (traps.get(ch) ?? 0) + 1);
    }
    const first = plan.cards[0];
    const nextChapter = first ? course.beats.find((b) => b.id === first.beatId)?.chapterId : undefined;
    const facts = chapters.reduce((n, c) => n + c.facts, 0);
    const durable = chapters.reduce((n, c) => n + c.factsDurable, 0);
    const days = Array.from({ length: 7 }, (_, i) => now - (6 - i) * DAY_MS);
    return { state, chapters, plan, traps, nextChapter, facts, durable, days };
  }, [saved, now]);

  if (!view) return <div className="cr-frame" aria-busy="true" />;
  const { state, chapters, plan, traps, nextChapter, facts, durable, days } = view;
  const daysLeft = state.examAt ? Math.max(0, Math.ceil((state.examAt - now) / DAY_MS)) : null;
  const minutes = Math.max(1, Math.round(plan.seconds / 60));
  const doneToday = state.sessionDays.includes(dayKey(now));
  const inProgress = chapters.reduce((n, c) => n + c.beats.learning + c.beats.shaky, 0);

  return (
    <div className="cr-frame">
      <header className="cr-head">
        <h1 className="cr-h1">3A2 progress</h1>
        {state.examAt ? (
          <div className="exam">
            Exam {fmtDate(state.examAt)}
            <br />
            {daysLeft} days
          </div>
        ) : null}
      </header>

      <main className="cr-main">
        <ol className="cr-annun" aria-label="Chapters of the 3A2 paper">
          {chapters.map((c, i) => {
            const has = chaptersWithContent.has(c.chapterId);
            const started = c.beats.learning + c.beats.shaky + c.beats.durable > 0;
            const pct = c.facts ? Math.round((100 * c.factsDurable) / c.facts) : 0;
            const nTraps = traps.get(c.chapterId) ?? 0;
            const cls = !started ? '' : pct >= 90 ? 'lit' : nTraps > 0 ? 'warn' : 'part';
            const label = !has
              ? 'not in this pilot yet'
              : !started
                ? 'not started'
                : `${pct}% durable${nTraps ? `, ${nTraps} to clear` : ''}`;
            return (
              <li
                key={c.chapterId}
                className={`cr-win ${cls} ${c.chapterId === nextChapter ? 'next' : ''}`}
                aria-label={`Chapter ${i + 1}, ${c.title}: ${label}`}
              >
                <span className="n" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="t" aria-hidden>
                  {c.title}
                </span>
                <span className="p" aria-hidden>
                  {started ? `${pct}%${nTraps ? ` ▲${nTraps}` : ''}` : c.chapterId === nextChapter ? 'next' : '—'}
                </span>
                {started && pct < 90 ? <i className="fill" style={{ width: `${pct}%` }} aria-hidden /> : null}
              </li>
            );
          })}
        </ol>
        <div className="cr-legend" aria-hidden>
          <span><i style={{ background: '#e3f1e7', border: '1px solid #9dcbae' }} />Durable</span>
          <span><i style={{ background: '#eef1f3', border: '1px solid #c3c8cd' }} />Learning</span>
          <span><i style={{ background: '#f8ebc8', border: '1px solid #e2be62' }} />▲ To clear</span>
          <span><i style={{ background: '#3a4148' }} />Not started</span>
        </div>

        <div className="cr-stat">
          <span className="l">Facts you&apos;ll still know on exam day</span>
          <span className="v">
            {durable.toLocaleString('en-CA')} <small>/ {facts.toLocaleString('en-CA')}</small>
          </span>
        </div>
        {inProgress > 0 ? (
          <p className="cr-muted" style={{ fontSize: 14.5, margin: '-4px 0 12px' }}>
            {inProgress} {inProgress === 1 ? 'topic is' : 'topics are'} underway. Each turns green once the model is sure
            you&apos;ll still know it on exam day, usually after a few spaced recalls.
          </p>
        ) : null}
        <div className="cr-week" aria-label="Study days this week">
          {days.map((d) => {
            const k = dayKey(d);
            const studied = state.sessionDays.includes(k);
            return (
              <div key={k} className={`${studied ? 'd' : ''} ${k === dayKey(now) ? 't' : ''}`} aria-label={`${new Date(d).toLocaleDateString('en-CA', { weekday: 'long' })}: ${studied ? 'studied' : 'no session'}`}>
                <i />
                {WEEK[new Date(d).getDay()]}
              </div>
            );
          })}
        </div>

        <p className="cr-plan">
          {plan.cards.length === 0 ? (
            <>Nothing is due. Everything you&apos;ve learned is holding; come back tomorrow.</>
          ) : (
            <>
              <b>{doneToday ? 'Extra session' : "Today's session"}:</b>{' '}
              {[
                plan.traps ? `${plan.traps} to clear` : '',
                plan.recalls ? `${plan.recalls} to recall` : '',
                plan.newBeats ? `${plan.newBeats} new` : '',
              ]
                .filter(Boolean)
                .join(', ') || 'a short top-up'}
              . About {minutes} min.
            </>
          )}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
          <label className="cr-field">
            Exam date
            <input
              type="date"
              value={state.examAt ? toInput(state.examAt) : ''}
              min={toInput(now + DAY_MS)}
              onChange={(e) => e.target.value && update((s) => ({ ...s, state: { ...s.state, examAt: fromInput(e.target.value) } }))}
            />
          </label>
          <label className="cr-field">
            Minutes a day
            <select value={state.dailyMinutes} onChange={(e) => update((s) => ({ ...s, state: { ...s.state, dailyMinutes: Number(e.target.value) } }))}>
              {[15, 30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="cr-draft">
          Pilot: Chapter 6 Valves only. Draft content, not yet verified. Progress is kept in this browser.{' '}
          <button className="cr-link" style={{ fontSize: 12 }} onClick={() => reset()}>Start over</button>
        </p>
      </main>

      <div className="cr-dock">
        {plan.cards.length ? (
          <Link href="/coach/session" className="cr-btn primary">
            {doneToday ? 'Keep going' : 'Start today'} · {minutes} min
          </Link>
        ) : (
          <button className="cr-btn primary" disabled>All caught up</button>
        )}
      </div>
    </div>
  );
}
