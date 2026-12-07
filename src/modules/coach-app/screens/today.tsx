'use client';
/**
 * Today. One primary action (the session the engine planned), the paper at a glance,
 * what's locked in for exam day, and the week. Nothing else competes for attention.
 */
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Coffee } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DAY_MS } from '@/coach/fsrs';
import { course } from '../content';
import {
  chapterViews, daysUntil, fmtDate, fmtLong, greeting, lastWeek, lockedIn, minutesLabel, planReason,
  studiedToday, todayPlan, tomorrowPlan,
} from '../model';
import { useCoach } from '../provider';
import { Annunciator, Legend, Ticker, ease } from '../ui';
import { PageHead } from './shell';

export function Today() {
  const { progress, name } = useCoach();
  const [now] = useState(() => Date.now());
  const v = useMemo(() => {
    const plan = todayPlan(progress, now);
    const chapters = chapterViews(progress, now);
    const first = plan.cards[0];
    const nextId = first ? course.beats.find((b) => b.id === first.beatId)?.chapterId ?? null : null;
    const done = studiedToday(progress, now).filter((s) => s.kind === 'daily');
    const tomorrow = tomorrowPlan(progress, now);
    return { plan, chapters, nextId, done, tomorrow, locked: lockedIn(chapters), week: lastWeek(progress, now) };
  }, [progress, now]);

  const { plan, chapters, nextId, done, tomorrow, locked, week } = v;
  const examAt = progress.state.examAt!;
  const days = daysUntil(examAt, now);
  const practiceFrom = examAt - 14 * DAY_MS;
  const goal = progress.state.dailyMinutes;
  const doneToday = done.length > 0;
  const total = plan.traps + plan.recalls + plan.newBeats || 1;
  const todayDone = done.reduce((a, s) => ({ seconds: a.seconds + s.seconds, answered: a.answered + s.answered, learned: a.learned + s.learned }), { seconds: 0, answered: 0, learned: 0 });

  const session = (
    <motion.section className="card session-card" aria-labelledby="today-session" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={ease}>
      {!doneToday && plan.cards.length ? (
        <>
          <p className="t-label" id="today-session">Today’s session</p>
          <div className="big num">{Math.max(1, Math.round(plan.seconds / 60))}<small>min</small></div>
          <div className="mix" aria-hidden>
            {plan.traps ? <i className="m-trap" style={{ width: `${(100 * plan.traps) / total}%` }} /> : null}
            {plan.recalls ? <i className="m-recall" style={{ width: `${(100 * plan.recalls) / total}%` }} /> : null}
            {plan.newBeats ? <i className="m-new" style={{ width: `${(100 * plan.newBeats) / total}%` }} /> : null}
          </div>
          <div className="mix-key">
            {plan.traps ? <span><i className="dot" style={{ background: 'var(--warn-fill)' }} /><b>{plan.traps}</b> missed to clear</span> : null}
            {plan.recalls ? <span><i className="dot" style={{ background: 'var(--ink-3)' }} /><b>{plan.recalls}</b> to recall</span> : null}
            {plan.newBeats ? <span><i className="dot" style={{ background: 'var(--act)' }} /><b>{plan.newBeats}</b> new</span> : null}
          </div>
          <p className="why">{planReason(plan)}</p>
          <Link href="/coach/session" className="btn btn-primary btn-block">Start session <ArrowRight size={19} /></Link>
        </>
      ) : doneToday ? (
        <>
          <p className="t-label" id="today-session">Today’s session</p>
          <h2 className="t-title" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><CheckCircle2 size={26} color="var(--ok)" /> Done for today</h2>
          <p className="t-body">
            {minutesLabel(todayDone.seconds)} · {todayDone.answered} answered{todayDone.learned ? ` · ${todayDone.learned} new topic${todayDone.learned === 1 ? '' : 's'}` : ''}.{' '}
            {tomorrow.cards.length ? `Tomorrow: about ${minutesLabel(tomorrow.seconds)}, ${tomorrow.recalls + tomorrow.traps} to recall.` : 'Nothing is due tomorrow yet.'}
          </p>
          {plan.cards.length ? <Link href="/coach/session" className="btn btn-quiet btn-block">Keep going · {minutesLabel(plan.seconds)}</Link> : null}
        </>
      ) : (
        <>
          <p className="t-label" id="today-session">Today’s session</p>
          <h2 className="t-title" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Coffee size={24} color="var(--ink-3)" /> You’re caught up</h2>
          <p className="t-body">Everything you’ve learned is holding, and there’s nothing new in this pilot yet. Topics come back as they near fading.</p>
          <Link href="/coach/review" className="btn btn-quiet btn-block">Practise anyway</Link>
        </>
      )}
    </motion.section>
  );

  const exam = (
    <section className="well" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 16 }} aria-label="Exam countdown">
      <div style={{ font: '700 40px/1 var(--display)', letterSpacing: '-.02em', minWidth: 64 }} className="num">{Math.max(0, days)}</div>
      <div style={{ display: 'grid', gap: 2 }}>
        <p style={{ margin: 0, fontWeight: 700 }}>{days === 1 ? 'day' : 'days'} to your {progress.examBooked ? 'exam' : 'target date'}</p>
        <p className="t-small">{fmtDate(examAt)} · {days > 14 ? `exam practice from ${fmtDate(practiceFrom)}` : 'exam practice phase'}</p>
      </div>
    </section>
  );

  const weekCard = (
    <section className="card card-pad" aria-labelledby="week-h" style={{ display: 'grid', gap: 14 }}>
      <div className="kv"><h2 className="t-label" id="week-h">This week</h2><span className="t-small">Goal {goal} min a day</span></div>
      <div className="week">
        {week.map((d) => {
          const pct = Math.min(100, (100 * d.minutes) / Math.max(1, goal));
          const isToday = d.key === week.at(-1)!.key;
          return (
            <div key={d.key} className={`d ${isToday ? 'today' : ''}`} aria-label={`${new Date(d.at).toLocaleDateString('en-CA', { weekday: 'long' })}: ${d.minutes} minutes`}>
              <div className={`col ${d.minutes >= goal ? 'hit' : ''}`}>
                <motion.i initial={{ height: 0 }} animate={{ height: `${pct}%` }} transition={{ ...ease, delay: 0.1 }} />
              </div>
              {new Date(d.at).toLocaleDateString('en-CA', { weekday: 'narrow' })}
            </div>
          );
        })}
      </div>
    </section>
  );

  const paper = (
    <section aria-labelledby="paper-h" style={{ display: 'grid', gap: 10 }}>
      <div className="kv"><h2 className="t-label" id="paper-h">The paper</h2><span className="t-small">Tap a lit chapter</span></div>
      <Annunciator chapters={chapters} nextId={nextId} />
      <Legend />
      <div className="card card-pad" style={{ display: 'grid', gap: 10, marginTop: 6 }}>
        <div className="kv">
          <span className="k">Facts you’ll still know on exam day</span>
          <span className="v"><Ticker value={locked.durable} /> <small>/ {locked.facts.toLocaleString('en-CA')}</small></span>
        </div>
        <div className="stackbar" aria-hidden><i className="s-durable" style={{ width: `${(100 * locked.durable) / Math.max(1, locked.facts)}%` }} /></div>
        <p className="t-small">A fact counts once the engine expects you to recall it on exam day without seeing it again. It takes a few spaced recalls.</p>
      </div>
    </section>
  );

  return (
    <div className="page page-wide">
      <PageHead label={fmtLong(now)} title={`${greeting(now)}${name ? `, ${name}` : ''}.`} />
      <div className="today-grid">
        <div className="stack">{session}{exam}{weekCard}</div>
        {paper}
      </div>
    </div>
  );
}
