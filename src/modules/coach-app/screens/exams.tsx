'use client';
/**
 * The exam bank (spec 2026-12-08): the mock exam, which is the real paper (founder direction
 * 2026-12-07): 100 questions across the chapters by the marks each carries, at the real pace,
 * no answers until you submit. Then practice by chapter, and every result so far.
 * Without the bank: one free 20-question sample mock, then what unlocks the rest.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronRight, Clock, ListChecks, Lock, Play, Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PAPER_MINUTES, PAPER_QUESTIONS, PASS, examMinutes, examName, fmtDate, newExam, newSampleExam, paperBlueprint, tookSample } from '../model';
import { useAccess } from '../access-context';
import { Locked } from './unlock';
import { BankPractice } from './bank-practice';
import { useCoach } from '../provider';
import { Confirm } from '../ui';
import { PageHead } from './shell';
import { useTo } from '../paper-provider';

export function Exams() {
  const to = useTo();
  const { progress, update, userId, flush } = useCoach();
  const router = useRouter();
  const access = useAccess();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  // The next exam, built exactly as Start will build it, so the copy can be honest about it.
  const sample = !access.bank;
  const preview = useMemo(() => (sample ? newSampleExam(progress, now) : newExam(progress, userId, now)), [progress, userId, now, sample]);
  const blueprint = useMemo(() => paperBlueprint(progress, preview), [progress, preview]);
  const n = preview.questionIds.length;
  const minutes = examMinutes(n);
  const full = n >= PAPER_QUESTIONS;
  const built = blueprint.filter((c) => c.supplied > 0);
  const fresh = preview.questionIds.filter((id) => !progress.state.exposure[id]).length;
  const active = progress.exams.find((e) => e.finishedAt === null);
  const done = progress.exams.filter((e) => e.finishedAt !== null).sort((a, b) => b.finishedAt! - a.finishedAt!);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    const e = sample ? newSampleExam(progress, Date.now()) : newExam(progress, userId, Date.now());
    update((p) => ({ ...p, exams: [...p.exams, e] }));
    await flush();
    router.push(to('/exam'));
  };

  const answered = active ? Object.values(active.answers).filter((a) => a.label).length : 0;
  const left = active ? Math.max(0, Math.round((active.endsAt - Date.now()) / 60_000)) : 0;
  const names = (list: typeof built) => list.map((c) => c.title).join(list.length === 2 ? ' and ' : ', ');

  return (
    <div className="page">
      <PageHead title="Exam bank" label="The real paper, cold and timed" />
      <div className="stack-lg">
        {active ? (
          <section className="card card-pad" style={{ display: 'grid', gap: 14, boxShadow: 'inset 0 0 0 2px var(--act), var(--shadow-2)' }}>
            <p className="t-label" style={{ color: 'var(--act)' }}>In progress</p>
            <h2 className="t-title">{examName(progress, active)}</h2>
            <p className="t-body">{answered} of {active.questionIds.length} answered · {left > 0 ? `${left} min left` : 'time is up'}</p>
            <Link href={to('/exam')} className="btn btn-primary btn-block"><Play size={18} /> Resume exam</Link>
          </section>
        ) : sample && tookSample(progress) ? (
          <Locked title="Mock exams are in the exam bank" body={`You’ve taken your free sample. Full ${PAPER_QUESTIONS}-question mocks, fresh every time, and practice on every question come with the exam bank or a Paper Pass.`} />
        ) : sample ? (
          <section className="card card-pad" style={{ display: 'grid', gap: 14 }} aria-labelledby="sample-h">
            <div style={{ display: 'grid', gap: 4 }}>
              <p className="t-label">Free sample</p>
              <h2 className="t-title" id="sample-h">A {n}-question taste of {progress.paperId}</h2>
            </div>
            <p className="t-body">{n} questions from across the chapters, weighted like the real paper, in {minutes} minutes. No answers until you submit; {PASS}% passes. One sample per paper.</p>
            <button className="btn btn-primary btn-block" onClick={() => setConfirm(true)} disabled={busy || n === 0}>{busy ? <span className="spin" /> : null}Start the sample mock</button>
          </section>
        ) : (
          <section className="card card-pad" style={{ display: 'grid', gap: 16 }} aria-labelledby="mock-h">
            <div style={{ display: 'grid', gap: 4 }}>
              <p className="t-label">Mock exam {progress.exams.filter((e) => e.kind !== 'chapter' && !e.sample).length + 1}</p>
              <h2 className="t-title" id="mock-h">The {progress.paperId} paper</h2>
            </div>

            <div className="paper" role="img" aria-label={`The ${PAPER_QUESTIONS} questions by chapter: ${blueprint.map((c) => `${c.title} ${c.share}`).join(', ')}. Built so far: ${names(built)}.`}>
              {blueprint.map((c) => <i key={c.chapterId} className={c.supplied ? 'on' : ''} style={{ flexGrow: c.share }} />)}
            </div>

            <div className="rows" style={{ margin: '0 -16px' }}>
              {[
                { Icon: ListChecks, t: `${PAPER_QUESTIONS} questions, weighted like the real paper`, d: 'Every chapter gets its share of the marks, and topics within a chapter are drawn the same way.' },
                { Icon: Clock, t: `${PAPER_MINUTES} minutes`, d: 'The real pace, a little under 2 minutes a question. The clock keeps running if you leave.' },
                { Icon: Lock, t: 'No answers until you submit', d: `Like the real thing. ${PASS}% passes.` },
                { Icon: Shuffle, t: 'Fresh every time', d: fresh === n ? 'Every question in it is one you haven’t seen.' : `No question repeats from an earlier mock while unused ones remain (${fresh} of ${n} new to you this time).` },
              ].map(({ Icon, t, d }) => (
                <div key={t} className="row" style={{ alignItems: 'flex-start', minHeight: 0 }}>
                  <Icon size={20} color="var(--ink-3)" style={{ flex: 'none', marginTop: 2 }} aria-hidden />
                  <span className="grow"><span className="title" style={{ fontSize: 16 }}>{t}</span><span className="sub">{d}</span></span>
                </div>
              ))}
            </div>

            {!full ? (
              <div className="well" style={{ padding: 14, display: 'grid', gap: 6 }}>
                <p style={{ margin: 0, fontWeight: 700 }}>This mock: {n} questions, {minutes} minutes</p>
                <p className="t-small">
                  Only {names(built)} {built.length === 1 ? 'is' : 'are'} built so far, so the mock is {built.length === 1 ? 'its' : 'their'} share of the {PAPER_QUESTIONS} questions at the same pace.
                  It grows to the full paper as chapters are released.
                </p>
              </div>
            ) : null}

            <button className="btn btn-primary btn-block" onClick={() => setConfirm(true)} disabled={busy || n === 0}>{busy ? <span className="spin" /> : null}Start mock exam</button>

            <details className="g-more">
              <summary>How the {PAPER_QUESTIONS} questions split <ChevronDown size={16} aria-hidden /></summary>
              <ol className="split">
                {blueprint.map((c, i) => (
                  <li key={c.chapterId} className={c.supplied ? 'on' : ''}>
                    <span className="num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="grow">{c.title}</span>
                    <b className="num">{c.share}</b>
                  </li>
                ))}
              </ol>
            </details>
          </section>
        )}

        <BankPractice />

        <section aria-labelledby="hist-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="hist-h">Results</h2>
          {done.length ? (
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {done.map((e) => {
                const pass = (e.score ?? 0) >= PASS;
                return (
                  <Link key={e.id} href={to(`/exams/${e.id}`)} className="row">
                    <span className="num" style={{ font: '700 26px/1 var(--display)', width: 54 }}>{e.score}<span style={{ fontSize: 14, color: 'var(--ink-3)' }}>%</span></span>
                    <span className="grow"><span className="title">{examName(progress, e)}</span><span className="sub">{fmtDate(e.finishedAt!)} · {e.questionIds.length} questions</span></span>
                    <span className={`chip ${pass ? 'chip-ok' : 'chip-bad'}`}>{pass ? 'Pass' : `Below ${PASS}`}</span>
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
        open={confirm} onOpenChange={setConfirm} title={`Start a ${minutes}-minute ${sample ? 'sample mock' : 'mock exam'}?`}
        body={`${n} questions. The clock starts now and keeps running if you leave. You can close the app and resume; answers are saved as you go.`}
        confirm="Start the clock" onConfirm={() => void start()}
      />
    </div>
  );
}
