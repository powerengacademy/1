'use client';
/** First run: welcome → paper → exam date → minutes → your plan. One question per screen. */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, BookOpen, ClipboardCheck, RefreshCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PAPER_ID, fmtLong, daysUntil, minutesLabel, todayPlan } from '../model';
import { useCoach } from '../provider';
import { Mark, ease } from '../ui';
import { ExamDatePicker, MinutesPicker, addMonths } from './plan-controls';

const STEPS = ['welcome', 'paper', 'date', 'time', 'plan'] as const;
type Step = (typeof STEPS)[number];

const PAPERS = [
  { id: '3A1', ready: false },
  { id: '3A2', ready: true },
  { id: '3B1', ready: false },
  { id: '3B2', ready: false },
];

export function Setup() {
  const { name, progress, update, flush } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [now] = useState(() => Date.now());
  const [step, setStep] = useState<Step>('welcome');
  const [dir, setDir] = useState(1);
  const [examAt, setExamAt] = useState(() => addMonths(now, 4));
  const [booked, setBooked] = useState(false);
  const [minutes, setMinutes] = useState(45);
  const [busy, setBusy] = useState(false);
  const i = STEPS.indexOf(step);

  // Already set up (e.g. a second device): nothing to do here.
  useEffect(() => {
    if (progress.setupAt && !busy) router.replace('/coach');
  }, [progress.setupAt, busy, router]);

  const go = (s: Step) => {
    setDir(STEPS.indexOf(s) > i ? 1 : -1);
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const draft = useMemo(() => ({ ...progress, state: { ...progress.state, examAt, dailyMinutes: minutes } }), [progress, examAt, minutes]);
  const first = useMemo(() => todayPlan(draft, now), [draft, now]);

  const finish = async (to: '/coach/session' | '/coach') => {
    if (busy) return;
    setBusy(true);
    const t = Date.now();
    update((p) => ({ ...p, setupAt: t, settingsAt: t, examBooked: booked, state: { ...p.state, examAt, dailyMinutes: minutes } }));
    await flush();
    router.replace(to);
  };

  const primary: Record<Step, { label: string; onClick: () => void }> = {
    welcome: { label: 'Build my plan', onClick: () => go('paper') },
    paper: { label: 'Continue', onClick: () => go('date') },
    date: { label: 'Continue', onClick: () => go('time') },
    time: { label: 'See my plan', onClick: () => go('plan') },
    plan: { label: 'Start my first session', onClick: () => void finish('/coach/session') },
  };

  const slide = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : {
    initial: { opacity: 0, x: 28 * dir }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -28 * dir },
  };

  return (
    <div className="focus">
      <div className="focus-bar" style={{ background: 'transparent', backdropFilter: 'none' }}>
        {i > 0 ? (
          <button className="icon-btn" aria-label="Back" onClick={() => go(STEPS[i - 1]!)}><ArrowLeft size={22} /></button>
        ) : (
          <span style={{ width: 44, display: 'grid', placeItems: 'center' }}><Mark size={28} /></span>
        )}
        <div className="meter" role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1}>
          <motion.i initial={false} animate={{ width: `${((i + 1) / STEPS.length) * 100}%` }} transition={ease} />
        </div>
        <span className="meter-count">{i + 1} of {STEPS.length}</span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} className="setup-body" {...slide} transition={ease}>
          {step === 'welcome' ? (
            <>
              <h1 className="t-hero">{name ? `Welcome, ${name}.` : 'Welcome.'}</h1>
              <p className="t-body">Two minutes to set your plan. Here’s how studying works:</p>
              <div className="card" style={{ padding: 6 }}>
                {[
                  { Icon: BookOpen, t: 'Learn in short pieces', d: 'A few facts and the textbook figure, then a question straight away.' },
                  { Icon: RefreshCcw, t: 'Kept, not crammed', d: 'Every topic comes back just before you’d forget it, so it’s still there on exam day.' },
                  { Icon: ClipboardCheck, t: 'Tested cold', d: 'Exams are built from questions you’ve never seen, at the real paper’s pace.' },
                ].map(({ Icon, t, d }) => (
                  <div key={t} className="row" style={{ alignItems: 'flex-start' }}>
                    <span style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--act-wash)', color: 'var(--act)', flex: 'none' }}><Icon size={20} /></span>
                    <span className="grow"><span className="title">{t}</span><span className="sub" style={{ fontSize: 15.5 }}>{d}</span></span>
                  </div>
                ))}
              </div>
            </>
          ) : step === 'paper' ? (
            <>
              <h1 className="t-hero">Which paper are you writing?</h1>
              <div className="stack" role="radiogroup" aria-label="Paper">
                {PAPERS.map((p) => (
                  <button key={p.id} type="button" role="radio" className="choice" aria-checked={p.id === PAPER_ID} disabled={!p.ready}>
                    <span className="radio" aria-hidden />
                    <span style={{ display: 'grid', gap: 2, flex: 1 }}>
                      <b style={{ font: '700 22px/1 var(--display)' }}>{p.id}</b>
                      <span className="t-small">{p.ready ? 'Codes, piping, valves, electrical, controls, safety' : 'In production'}</span>
                    </span>
                    {p.ready ? <span className="chip chip-act">Available</span> : <span className="chip chip-plain">Coming</span>}
                  </button>
                ))}
              </div>
              <p className="t-small">3A2 is open first. This pilot holds Chapter 6, Valves; the other chapters follow.</p>
            </>
          ) : step === 'date' ? (
            <>
              <h1 className="t-hero">When do you write?</h1>
              <ExamDatePicker examAt={examAt} booked={booked} now={now} onChange={(t, b) => { setExamAt(t); setBooked(b); }} />
            </>
          ) : step === 'time' ? (
            <>
              <h1 className="t-hero">How long on a normal day?</h1>
              <p className="t-body">Be realistic: a plan you keep beats a plan you don’t.</p>
              <MinutesPicker minutes={minutes} onChange={setMinutes} examAt={examAt} now={now} />
            </>
          ) : (
            <>
              <h1 className="t-hero">Your plan</h1>
              <div className="card" style={{ padding: 4 }}>
                {[
                  ['Paper', '3A2'],
                  [booked ? 'Exam' : 'Target', `${fmtLong(examAt)} · ${daysUntil(examAt, now)} days`],
                  ['Each day', `${minutes} min`],
                  ['First session', first.cards.length ? `${minutesLabel(first.seconds)} · ${first.newBeats} new topic${first.newBeats === 1 ? '' : 's'}` : 'Ready when you are'],
                ].map(([k, v]) => (
                  <div key={k} className="row" style={{ minHeight: 56 }}>
                    <span className="grow"><span className="sub">{k}</span></span>
                    <span style={{ fontWeight: 700, textAlign: 'right' }}>{v}</span>
                  </div>
                ))}
              </div>
              <p className="t-small">Each day’s session is planned fresh: misses first, then topics about to fade, then new material. Change any of this in Account.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="focus-dock" style={{ maxWidth: 560, flexDirection: 'column' }}>
        <button className="btn btn-primary btn-block" onClick={primary[step].onClick} disabled={busy}>
          {busy ? <span className="spin" /> : null}{primary[step].label}
        </button>
        {step === 'plan' ? <button className="btn btn-text" style={{ alignSelf: 'center', border: 0 }} onClick={() => void finish('/coach')} disabled={busy}>Look around first</button> : null}
      </div>
    </div>
  );
}
