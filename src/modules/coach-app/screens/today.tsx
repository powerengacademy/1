'use client';
/**
 * Today. One panel: days to the target date, time actually studied against the daily target,
 * the session the engine planned (one primary action) and the week, which folds away to
 * the essentials. Then the paper at a glance and what's locked in.
 */
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { course } from '../content';
import {
  chapterViews, dayKey, daysUntil, missedQuestionIds, fmtDate, fmtLong, greeting, lastWeek, lockedIn, minutesLabel, planReason,
  streakDays, studyMinutes, studySeconds, topicPace, todayPlan, tomorrowPlan,
} from '../model';
import { useCoach } from '../provider';
import { Annunciator, Legend, Ticker, ease } from '../ui';
import { PageHead } from './shell';

const FOLD_KEY = 'cx.today.folded';

export function Today() {
  const { progress, name } = useCoach();
  const [now] = useState(() => Date.now());
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (localStorage.getItem(FOLD_KEY) === '1') setOpen(false);
  }, []);
  const toggle = () => {
    setOpen((o) => {
      localStorage.setItem(FOLD_KEY, o ? '1' : '0');
      return !o;
    });
  };

  const v = useMemo(() => {
    const plan = todayPlan(progress, now);
    const chapters = chapterViews(progress, now);
    const first = plan.cards[0];
    const nextId = first ? course.beats.find((b) => b.id === first.beatId)?.chapterId ?? null : null;
    return {
      plan, chapters, nextId, tomorrow: tomorrowPlan(progress, now), locked: lockedIn(chapters),
      week: lastWeek(progress, now), minutes: studyMinutes(progress, now), streak: streakDays(progress, now),
      begun: studySeconds(progress, dayKey(now)) > 0, toRedo: missedQuestionIds(progress).length, pace: topicPace(progress, now),
    };
  }, [progress, now]);

  const { plan, chapters, nextId, tomorrow, locked, week, minutes, streak, begun, toRedo, pace } = v;
  const examAt = progress.state.examAt!;
  const days = Math.max(0, daysUntil(examAt, now));
  const goal = progress.state.dailyMinutes;
  const met = minutes >= goal;
  const total = plan.traps + plan.recalls + plan.newBeats || 1;
  const sessionLen = minutesLabel(plan.seconds);
  const lessonFirst = plan.cards[0]?.type === 'learn';
  const startLabel = begun ? 'Continue studying' : lessonFirst ? 'Start lesson' : 'Start session';
  const topics = (n: number) => `${n} new topic${n === 1 ? '' : 's'}`;
  // The headline: what today asks for, in topics (the daily pace for the whole book).
  const headline = !pace ? null
    : pace.left > 0 && pace.available > 0 ? `Learn ${topics(pace.left)} today to stay on track`
      : pace.left > 0 ? `You’ve learned all ${pace.built} topics built so far`
        : pace.perDay > 0 ? `Today’s ${topics(pace.perDay)} learned`
          : null;
  // When fewer topics are built than the pace asks for, say so plainly.
  const builtNote = !pace || pace.left === 0 ? null
    : pace.available === 0 ? `Staying on track takes about ${topics(pace.perDay)} a day. More unlock here as chapters are released.`
      : null;
  // When the session takes every topic built so far, the reason says so once.
  const lastBuilt = !!pace && pace.left > pace.available && plan.newBeats > 0 && plan.newBeats >= pace.available;
  const mixed = plan.traps + plan.recalls + plan.newBeats > 0;

  const action = plan.cards.length ? (
    <Link href="/coach/session" className={`btn ${met ? 'btn-quiet' : 'btn-primary'} btn-block`}>
      {met ? `Keep going · about ${sessionLen}` : <>{startLabel} <ArrowRight size={19} /></>}
    </Link>
  ) : toRedo ? (
    <Link href="/coach/session?review=missed" className="btn btn-quiet btn-block">Redo {toRedo} {toRedo === 1 ? 'miss' : 'misses'}</Link>
  ) : (
    <Link href="/coach/exams" className="btn btn-quiet btn-block">Take a mock exam</Link>
  );

  const goalBar = (
    <div className="goal">
      <div className="goal-row">
        <span className="goal-num num">{minutes}<small> of {goal} min today</small></span>
        {met ? <span className="chip chip-ok"><CheckCircle2 size={15} aria-hidden /> Target met</span> : null}
      </div>
      <div className="goal-bar" role="progressbar" aria-label="Study time today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(minutes, goal)}>
        <motion.i className={met ? 'ok' : ''} initial={false} animate={{ width: `${Math.min(100, (100 * minutes) / Math.max(1, goal))}%` }} transition={ease} />
      </div>
    </div>
  );

  const next = (
    <div className="tp-next">
      <p className="t-label" id="today-session">
        {met ? 'More if you want it' : begun ? 'Next up' : 'Today’s session'}
        {plan.cards.length ? <span className="t-small" style={{ textTransform: 'none', letterSpacing: 0 }}> · about {sessionLen}</span> : null}
      </p>
      {headline ? <h2 className="tp-title">{headline}</h2> : null}
      {plan.cards.length ? (
        <>
          {mixed ? <div className="mix" aria-hidden>
            {plan.traps ? <i className="m-trap" style={{ width: `${(100 * plan.traps) / total}%` }} /> : null}
            {plan.recalls ? <i className="m-recall" style={{ width: `${(100 * plan.recalls) / total}%` }} /> : null}
            {plan.newBeats ? <i className="m-new" style={{ width: `${(100 * plan.newBeats) / total}%` }} /> : null}
          </div> : null}
          <div className="mix-key">
            {plan.traps ? <span><i className="dot" style={{ background: 'var(--warn-fill)' }} /><b>{plan.traps}</b> missed to redo</span> : null}
            {plan.recalls ? <span><i className="dot" style={{ background: 'var(--ink-3)' }} /><b>{plan.recalls}</b> to recall</span> : null}
            {plan.newBeats ? <span><i className="dot" style={{ background: 'var(--act)' }} /><b>{plan.newBeats}</b> new</span> : null}
          </div>
          <p className="why">{planReason(plan, { lastBuilt })}{builtNote ? ` ${builtNote}` : ''}</p>
        </>
      ) : (
        <p className="why">
          {builtNote ?? 'Nothing else is due today.'}
          {' '}{tomorrow.cards.length ? `Tomorrow: ${tomorrow.recalls + tomorrow.traps} to recall${tomorrow.newBeats ? ` and ${topics(tomorrow.newBeats)}` : ''}, about ${minutesLabel(tomorrow.seconds)}.` : ''}
          {toRedo ? ' Meanwhile, redo your misses.' : ' Meanwhile, a mock exam shows where you stand.'}
        </p>
      )}
    </div>
  );

  const strip = (
    <div className="tp-week">
      <span className="t-small">{streak ? <><b className="num t-ink">{streak}</b>-day streak</> : 'No streak yet'}</span>
      <div className="wk-pips" role="img" aria-label={`Last 7 days: ${week.map((d) => `${new Date(d.at).toLocaleDateString('en-CA', { weekday: 'short' })} ${d.minutes} min`).join(', ')}`}>
        {week.map((d, i) => (
          <span key={d.key} className={`wk-pip ${d.minutes >= goal ? 'hit' : d.minutes > 0 ? 'some' : ''} ${i === week.length - 1 ? 'today' : ''}`}>
            <i />
            {new Date(d.at).toLocaleDateString('en-CA', { weekday: 'narrow' })}
          </span>
        ))}
      </div>
    </div>
  );

  const panel = (
    <section className="card today-panel" aria-label="Today">
      <button type="button" className="tp-head" onClick={toggle} aria-expanded={open} aria-controls="tp-body">
        <span className="tp-days num">{days}</span>
        <span className="tp-when">
          <span className="tp-what">{days === 1 ? 'day' : 'days'} to your {progress.examBooked ? 'exam' : 'target date'}</span>
          <span className="t-small">{progress.examBooked ? 'Exam date' : 'Target ready date'}: {fmtDate(examAt)}</span>
        </span>
        <ChevronDown className="tp-chev" size={22} aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        <span className="sr">{open ? 'Collapse' : 'Expand'} today’s summary</span>
      </button>
      {goalBar}
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id="tp-body" key="body" className="tp-body"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={ease}
          >
            <div className="tp-inner">{next}{strip}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {action}
    </section>
  );

  const paper = (
    <section aria-labelledby="paper-h" style={{ display: 'grid', gap: 10 }}>
      <div className="kv"><h2 className="t-label" id="paper-h">The paper</h2><span className="t-small">Tap a lit chapter</span></div>
      <Annunciator chapters={chapters} nextId={nextId} />
      <Legend />
      <div className="card card-pad" style={{ display: 'grid', gap: 10, marginTop: 6 }}>
        <div className="kv">
          <span className="k">Facts locked in</span>
          <span className="v"><Ticker value={locked.durable} /> <small>/ {locked.facts.toLocaleString('en-CA')}</small></span>
        </div>
        <div className="stackbar" aria-hidden><i className="s-durable" style={{ width: `${(100 * locked.durable) / Math.max(1, locked.facts)}%` }} /></div>
        <p className="t-small">A fact locks in once you’ve recalled its topic after a 1-day gap and again after a 3-day gap, and stays locked in while its recalls are kept up.</p>
      </div>
    </section>
  );

  return (
    <div className="page page-wide">
      <PageHead label={fmtLong(now)} title={`${greeting(now)}${name ? `, ${name}` : ''}.`} />
      <div className="today-grid">
        <div className="stack">{panel}</div>
        {paper}
      </div>
    </div>
  );
}
