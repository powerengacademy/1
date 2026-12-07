'use client';
/**
 * Taking an exam: timer, one question at a time, change your answer freely, flag for later,
 * a question map, submit with a clear count of what's unanswered. Auto-submits at time.
 */
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Flag, Grid3x3, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { correctOf, questionText } from '../content';
import { examScore, recordAnswer, type Exam } from '../model';
import { useCoach } from '../provider';
import { QuestionFigures } from '../prose';
import { TextGate } from '../text-gate';
import { Confirm, Sheet, ease } from '../ui';

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function ExamRun() {
  const { progress } = useCoach();
  const ids = progress.exams.find((e) => e.finishedAt === null)?.questionIds;
  const need = useMemo(() => ({ questions: ids ?? [] }), [ids]);
  return <TextGate need={need} focus>{() => <ExamRunBody />}</TextGate>;
}

function ExamRunBody() {
  const { progress, update, buzz, flush } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const exam = progress.exams.find((e) => e.finishedAt === null);
  const [i, setI] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [map, setMap] = useState(false);
  const [submit, setSubmit] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const shown = useRef(performance.now());
  const submitted = useRef(false);

  useEffect(() => {
    if (!exam && !submitted.current) router.replace('/coach/exams');
  }, [exam, router]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  /** Time on the current question goes to that question's total. */
  const bank = useCallback(() => {
    if (!exam) return;
    const qid = exam.questionIds[i];
    if (!qid) return;
    const add = performance.now() - shown.current;
    shown.current = performance.now();
    if (add < 250) return;
    update((p) => ({
      ...p,
      exams: p.exams.map((e) => (e.id !== exam.id ? e : { ...e, answers: { ...e.answers, [qid]: { label: e.answers[qid]?.label ?? null, ms: (e.answers[qid]?.ms ?? 0) + add } } })),
    }));
  }, [exam, i, update]);

  const goTo = (n: number) => {
    bank();
    setI(n);
    window.scrollTo({ top: 0 });
  };

  const finish = useCallback(async () => {
    if (!exam || submitted.current) return;
    submitted.current = true;
    bank();
    const at = Date.now();
    update((p) => {
      const e = p.exams.find((x) => x.id === exam.id);
      if (!e) return p;
      const done: Exam = { ...e, finishedAt: at, score: examScore(e, correctOf) };
      let next = { ...p, exams: p.exams.map((x) => (x.id === e.id ? done : x)) };
      // Exam answers are real evidence of memory (cold reads); unanswered ones aren't.
      for (const qid of e.questionIds) {
        const a = e.answers[qid];
        if (!a?.label) continue;
        next = recordAnswer(next, { questionId: qid, correct: a.label === correctOf(qid), ms: Math.max(1000, a.ms), at, context: 'mock' });
      }
      return next;
    });
    await flush();
    router.replace(`/coach/exams/${exam.id}`);
  }, [exam, bank, update, flush, router]);

  // Time's up: submit.
  useEffect(() => {
    if (exam && now >= exam.endsAt) void finish();
  }, [now, exam, finish]);

  if (!exam) return null;
  const qid = exam.questionIds[i]!;
  const qt = questionText(qid);
  const picked = exam.answers[qid]?.label ?? null;
  const flagged = exam.flagged.includes(qid);
  const remaining = exam.endsAt - now;
  const answered = exam.questionIds.filter((id) => exam.answers[id]?.label).length;
  const unanswered = exam.questionIds.length - answered;
  const last = i === exam.questionIds.length - 1;

  const choose = (label: string) => {
    buzz('tap');
    update((p) => ({
      ...p,
      exams: p.exams.map((e) => (e.id !== exam.id ? e : { ...e, answers: { ...e.answers, [qid]: { label, ms: e.answers[qid]?.ms ?? 0 } } })),
    }));
  };
  const toggleFlag = () => update((p) => ({
    ...p,
    exams: p.exams.map((e) => (e.id !== exam.id ? e : { ...e, flagged: flagged ? e.flagged.filter((x) => x !== qid) : [...e.flagged, qid] })),
  }));

  const lines = (qt?.stem ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const items = lines.filter((l) => /^\d+[).]\s/.test(l));
  const lead = lines.filter((l) => !/^\d+[).]\s/.test(l)).join(' ');

  return (
    <div className="focus">
      <div className="focus-bar">
        <button className="bar-exit" onClick={() => setLeaving(true)}><X size={20} aria-hidden />Exit</button>
        <button className="icon-btn" aria-label="Question map" onClick={() => { bank(); setMap(true); }}><Grid3x3 size={22} /></button>
        <div className="meter" aria-hidden><motion.i initial={false} animate={{ width: `${(answered / exam.questionIds.length) * 100}%` }} transition={ease} /></div>
        <span className="meter-count">{i + 1} of {exam.questionIds.length}</span>
        <span className={`timer ${remaining < 5 * 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left ${clock(remaining)}`}>{clock(remaining)}</span>
      </div>

      {/* No exit animation: a tap during a slide-out must never land on the previous question. */}
      <motion.main key={qid} className="focus-body" initial={reduce ? { opacity: 0 } : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={ease}>
          <div className="kv" style={{ marginBottom: 12 }}>
            <p className="t-label">Question {i + 1}</p>
            <button type="button" className={`btn btn-sm ${flagged ? 'btn-quiet' : 'btn-text'}`} aria-pressed={flagged} onClick={toggleFlag} style={flagged ? { color: 'var(--warn)', boxShadow: 'inset 0 0 0 1.5px var(--warn-line)', background: 'var(--warn-wash)' } : { border: 0 }}>
              <Flag size={16} /> {flagged ? 'Flagged' : 'Flag for later'}
            </button>
          </div>
          <h1 className="stem">{lead}</h1>
          {items.length ? (
            <ol className="statements">
              {items.map((l) => {
                const m = l.match(/^(\d+)[).]\s+(.*)$/);
                return <li key={l}><span className="n">{m?.[1]}</span><span>{m?.[2]}</span></li>;
              })}
            </ol>
          ) : null}
          <QuestionFigures questionId={qid} />
          <div className="opts" role="radiogroup" aria-label="Answers">
            {qt?.options.map((o) => (
              <motion.button key={o.label} type="button" role="radio" aria-checked={picked === o.label} className={`opt ${picked === o.label ? 'sel' : ''}`} onClick={() => choose(o.label)} whileTap={reduce ? undefined : { scale: 0.985 }}>
                <span className="key" aria-hidden>{o.label}</span><span>{o.text}</span>
              </motion.button>
            ))}
          </div>
      </motion.main>

      <div className="focus-dock">
        <button className="btn btn-quiet" aria-label="Previous question" onClick={() => goTo(i - 1)} disabled={i === 0}><ArrowLeft size={20} /></button>
        {last ? (
          <button className="btn btn-primary btn-block" style={{ flex: 1 }} onClick={() => { bank(); setSubmit(true); }}>Review &amp; submit</button>
        ) : (
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => goTo(i + 1)}>Next <ArrowRight size={19} /></button>
        )}
      </div>

      <Sheet open={map} onOpenChange={setMap} label={`${answered} answered · ${exam.flagged.length} flagged`} title="Question map">
        <div className="navgrid">
          {exam.questionIds.map((id, n) => (
            <button key={id} type="button" className={`navcell ${exam.answers[id]?.label ? 'done' : ''} ${n === i ? 'cur' : ''}`} onClick={() => { setMap(false); goTo(n); }} aria-label={`Question ${n + 1}${exam.answers[id]?.label ? ', answered' : ', not answered'}${exam.flagged.includes(id) ? ', flagged' : ''}`}>
              {n + 1}{exam.flagged.includes(id) ? <i className="flag" aria-hidden /> : null}
            </button>
          ))}
        </div>
        <div className="legend" style={{ marginTop: 14 }}>
          <span><i style={{ background: 'var(--ink-2)' }} />Answered</span>
          <span><i style={{ background: 'var(--card)', boxShadow: 'inset 0 0 0 1px var(--hair)' }} />Not yet</span>
          <span><i style={{ background: 'var(--warn-fill)', borderRadius: 6 }} />Flagged</span>
        </div>
        <button className="btn btn-primary btn-block" style={{ marginTop: 18 }} onClick={() => { setMap(false); setSubmit(true); }}>Submit exam</button>
      </Sheet>

      <Confirm
        open={submit} onOpenChange={setSubmit}
        title={unanswered ? `${unanswered} question${unanswered === 1 ? '' : 's'} unanswered` : 'Submit your exam?'}
        body={unanswered ? 'Unanswered questions count as wrong, as they do on the real paper. Submit anyway?' : `All ${exam.questionIds.length} answered${exam.flagged.length ? `, ${exam.flagged.length} flagged` : ''}. You’ll see your score and every answer straight away.`}
        confirm="Submit" cancel={unanswered ? 'Keep working' : 'Not yet'} onConfirm={() => void finish()}
      />
      <Confirm
        open={leaving} onOpenChange={setLeaving}
        title="Leave the exam for now?"
        body={`Your answers are saved, but the clock keeps running, as it would in the exam hall: ${clock(remaining)} left. Resume it from Exams.`}
        confirm="Leave for now" cancel="Stay" onConfirm={() => { bank(); void flush().then(() => router.push('/coach/exams')); }}
      />
    </div>
  );
}
