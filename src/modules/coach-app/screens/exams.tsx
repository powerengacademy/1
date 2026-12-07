'use client';
/** Exams: start or resume one, and every result so far. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Clock, ListChecks, Lock, Play } from 'lucide-react';
import { useState } from 'react';
import { EXAM_LENGTH, EXAM_MINUTES, PASS, fmtDate, newExam } from '../model';
import { useCoach } from '../provider';
import { Confirm } from '../ui';
import { PageHead } from './shell';

export function Exams() {
  const { progress, update, userId, flush } = useCoach();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = progress.exams.find((e) => e.finishedAt === null);
  const done = progress.exams.filter((e) => e.finishedAt !== null).sort((a, b) => b.finishedAt! - a.finishedAt!);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    const e = newExam(progress, userId, Date.now());
    update((p) => ({ ...p, exams: [...p.exams, e] }));
    await flush();
    router.push('/coach/exam');
  };

  const answered = active ? Object.values(active.answers).filter((a) => a.label).length : 0;
  const left = active ? Math.max(0, Math.round((active.endsAt - Date.now()) / 60_000)) : 0;

  return (
    <div className="page">
      <PageHead title="Exams" label="Cold, timed, weighted" />
      <div className="stack-lg">
        {active ? (
          <section className="card card-pad" style={{ display: 'grid', gap: 14, boxShadow: 'inset 0 0 0 2px var(--act), var(--shadow-2)' }}>
            <p className="t-label" style={{ color: 'var(--act)' }}>In progress</p>
            <h2 className="t-title">Exam {active.number}</h2>
            <p className="t-body">{answered} of {active.questionIds.length} answered · {left > 0 ? `${left} min left` : 'time is up'}</p>
            <Link href="/coach/exam" className="btn btn-primary btn-block"><Play size={18} /> Resume exam</Link>
          </section>
        ) : (
          <section className="card card-pad" style={{ display: 'grid', gap: 16 }}>
            <h2 className="t-title">Exam {progress.exams.length + 1}</h2>
            <div className="rows" style={{ margin: '0 -16px' }}>
              {[
                { Icon: ListChecks, t: `${EXAM_LENGTH} questions you haven’t seen`, d: 'Drawn from a reserve that never appears in daily sessions.' },
                { Icon: Clock, t: `${EXAM_MINUTES} minutes`, d: 'The real paper’s pace: 180 minutes for 100 questions.' },
                { Icon: Lock, t: 'No answers until you submit', d: `Like the real thing. ${PASS}% is the pass mark.` },
              ].map(({ Icon, t, d }) => (
                <div key={t} className="row" style={{ alignItems: 'flex-start', minHeight: 0 }}>
                  <Icon size={20} color="var(--ink-3)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
                  <span className="grow"><span className="title" style={{ fontSize: 16 }}>{t}</span><span className="sub">{d}</span></span>
                </div>
              ))}
            </div>
            <button className="btn btn-primary btn-block" onClick={() => setConfirm(true)} disabled={busy}>{busy ? <span className="spin" /> : null}Start exam</button>
            <p className="t-small">This pilot draws from Chapter 6, Valves. Full 100-question papers open as the other chapters arrive.</p>
          </section>
        )}

        <section aria-labelledby="hist-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="hist-h">Results</h2>
          {done.length ? (
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {done.map((e) => {
                const pass = (e.score ?? 0) >= PASS;
                return (
                  <Link key={e.id} href={`/coach/exams/${e.id}`} className="row">
                    <span className="num" style={{ font: '700 26px/1 var(--display)', width: 54 }}>{e.score}<span style={{ fontSize: 14, color: 'var(--ink-3)' }}>%</span></span>
                    <span className="grow"><span className="title">Exam {e.number}</span><span className="sub">{fmtDate(e.finishedAt!)}</span></span>
                    <span className={`chip ${pass ? 'chip-ok' : 'chip-bad'}`}>{pass ? 'Pass' : 'Below 65'}</span>
                    <ChevronRight className="chev" size={20} aria-hidden />
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="t-small" style={{ fontSize: 15.5 }}>No exams yet. The first one sets your baseline; take it whenever you like, even before you’ve learned much.</p>
          )}
        </section>
      </div>
      <Confirm
        open={confirm} onOpenChange={setConfirm} title={`Start a ${EXAM_MINUTES}-minute exam?`}
        body={`The clock starts now and keeps running if you leave. You can close the app and resume; answers are saved as you go.`}
        confirm="Start the clock" onConfirm={() => void start()}
      />
    </div>
  );
}
