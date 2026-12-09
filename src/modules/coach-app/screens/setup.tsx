'use client';
/** First run: welcome → paper → exam date → your plan. One question per screen. */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, BookOpen, ClipboardCheck, RefreshCcw } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CLASSES, CLASS_LABEL, classInDevelopment, paperList, papersOfClass } from '@/modules/papers';
import { useEffect, useMemo, useState } from 'react';
import { bookTopics, daysUntil, fmtLong, startPace } from '../model';
import { useCoach } from '../provider';
import { Mark, ease } from '../ui';
import { ExamDatePicker, addMonths } from './plan-controls';
import { useTo } from '../paper-provider';

const STEPS = ['welcome', 'paper', 'date', 'plan'] as const;
type Step = (typeof STEPS)[number];


export function Setup() {
  const to = useTo();
  const { name, progress, update, flush } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [now] = useState(() => Date.now());
  // Picking another paper opens that paper's setup at the date step (?step=date).
  const asked = useSearchParams()?.get('step');
  const [step, setStep] = useState<Step>(() => (STEPS as readonly string[]).includes(asked ?? '') ? asked as Step : 'welcome');
  const [dir, setDir] = useState(1);
  const [examAt, setExamAt] = useState(() => addMonths(now, 4));
  const [booked, setBooked] = useState(false);
  const [busy, setBusy] = useState(false);
  const i = STEPS.indexOf(step);

  // Already set up (e.g. a second device): nothing to do here.
  useEffect(() => {
    if (progress.setupAt && !busy) router.replace(to());
  }, [progress.setupAt, busy, router, to]);

  const go = (s: Step) => {
    setDir(STEPS.indexOf(s) > i ? 1 : -1);
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const perDay = useMemo(() => startPace(progress.paperId, examAt, now), [progress.paperId, examAt, now]);

  const finish = async (dest: string) => {
    if (busy) return;
    setBusy(true);
    const t = Date.now();
    update((p) => ({ ...p, setupAt: t, settingsAt: t, examBooked: booked, state: { ...p.state, examAt } }));
    await flush();
    router.replace(dest);
  };

  const primary: Record<Step, { label: string; onClick: () => void }> = {
    welcome: { label: 'Build my plan', onClick: () => go('paper') },
    paper: { label: 'Continue', onClick: () => go('date') },
    date: { label: 'See my plan', onClick: () => go('plan') },
    plan: { label: 'Open my plan', onClick: () => void finish(to()) },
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
                  { Icon: BookOpen, t: 'Learn in lessons', d: 'Each topic taught in short steps with the textbook figure, then a question straight away.' },
                  { Icon: RefreshCcw, t: 'Wrong answers, baked in', d: 'Anything you get wrong comes back the next day, then after 3 and 7 days, until it sticks.' },
                  { Icon: ClipboardCheck, t: 'Kept on pace', d: 'You’ll see how many topics a day get you ready by your date, and whether you’re on track.' },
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
                {CLASSES.map((c) => classInDevelopment(c) ? (
                  <div key={c} className="choice" aria-disabled="true" style={{ opacity: 0.62 }}>
                    <span style={{ display: 'grid', gap: 2, flex: 1 }}>
                      <b style={{ font: '700 19px/1.1 var(--display)' }}>{CLASS_LABEL[c]}</b>
                      <span className="t-small">{paperList(c)}: in development</span>
                    </span>
                    <span className="chip chip-plain">Coming</span>
                  </div>
                ) : (
                  <div key={c} style={{ display: 'grid', gap: 8 }}>
                    <p className="t-label">{CLASS_LABEL[c]}</p>
                    {papersOfClass(c).map((p) => {
                      const live = p.status !== 'development';
                      const here = p.code === progress.paperId;
                      return (
                        <button key={p.code} type="button" role="radio" className="choice" aria-checked={here} disabled={!live}
                          onClick={() => { if (!here) router.replace(`/app/${p.code.toLowerCase()}/setup?step=date`); }}>
                          <span className="radio" aria-hidden />
                          <span style={{ display: 'grid', gap: 2, flex: 1 }}>
                            <b style={{ font: '700 22px/1 var(--display)' }}>{p.code}</b>
                            <span className="t-small">{p.subject ?? 'In development'}</span>
                          </span>
                          {!live ? <span className="chip chip-plain">Coming</span>
                            : p.status === 'legacy' ? <span className="chip chip-plain">Older format</span>
                              : <span className="chip chip-act">New</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <p className="t-small">Each paper keeps its own plan and progress. You can add another paper later.</p>
            </>
          ) : step === 'date' ? (
            <>
              <h1 className="t-hero">When do you write?</h1>
              <ExamDatePicker examAt={examAt} booked={booked} now={now} onChange={(t, b) => { setExamAt(t); setBooked(b); }} />
            </>
          ) : (
            <>
              <h1 className="t-hero">Your plan</h1>
              <div className="card" style={{ padding: 4 }}>
                {[
                  ['Paper', progress.paperId],
                  [booked ? 'Exam' : 'Target', `${fmtLong(examAt)} · ${daysUntil(examAt, now)} days`],
                  ['Each day', `Learn ${perDay} topic${perDay === 1 ? '' : 's'}`],
                ].map(([k, v]) => (
                  <div key={k} className="row" style={{ minHeight: 56 }}>
                    <span className="grow"><span className="sub">{k}</span></span>
                    <span style={{ fontWeight: 700, textAlign: 'right' }}>{v}</span>
                  </div>
                ))}
              </div>
              <p className="t-small">That covers all {bookTopics(progress.paperId).toLocaleString('en-CA')} topics in the book with two weeks to spare for exams. Change your date any time in Account.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="focus-dock" style={{ maxWidth: 560, flexDirection: 'column' }}>
        <button className="btn btn-primary btn-block" onClick={primary[step].onClick} disabled={busy}>
          {busy ? <span className="spin" /> : null}{primary[step].label}
        </button>
      </div>
    </div>
  );
}
