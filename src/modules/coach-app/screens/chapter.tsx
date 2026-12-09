'use client';
/**
 * One chapter (founder direction 2026-12-07: the focus is the learning). First its lessons in
 * book order, with the one to do next carrying the only big button, ending in the chapter
 * exam. Then the chapter's questions: practise them, and review the ones you got wrong.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, ChevronRight, ClipboardCheck, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PASS, chapterExamInfo, chapterViews, examName, fmtDay, lessonViews, newChapterExam, practiceQuestions, reviewSummary,
} from '../model';
import { useCoach } from '../provider';
import { Confirm } from '../ui';
import { useTo, usePaper } from '../paper-provider';
import { useAccess } from '../access-context';

export function Chapter({ id }: { id: string }) {
  const { beatText } = usePaper();
  const to = useTo();
  const { progress, update, userId, flush } = useCoach();
  const access = useAccess();
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const view = useMemo(() => chapterViews(progress).find((c) => c.id === id), [progress, id]);
  const lessonList = useMemo(() => lessonViews(progress, id), [progress, id]);
  const current = useMemo(() => lessonList.find((x) => x.state !== 'done' && access.lesson(x.lesson.id)) ?? null, [lessonList, access]);
  const exam = useMemo(() => chapterExamInfo(progress, id), [progress, id]);
  const practice = useMemo(() => practiceQuestions(progress, id, { open: access.question }).length, [progress, id, access]);
  const review = useMemo(() => reviewSummary(progress, now, { chapterId: id }), [progress, now, id]);

  if (!view) {
    return (
      <div className="page">
        <h1 className="t-hero">Chapter not found</h1>
        <Link href={to()} className="btn btn-primary" style={{ marginTop: 16 }}>Back to Today</Link>
      </div>
    );
  }

  const startExam = async () => {
    if (busy) return;
    setBusy(true);
    const e = newChapterExam(progress, userId, id, Date.now());
    update((p) => ({ ...p, exams: [...p.exams, e] }));
    await flush();
    router.push(to('/exam'));
  };
  // The exam is the next step once every lesson is done and it hasn't been passed yet.
  const examIsNext = !current && exam.ready && (exam.best === null || exam.best < PASS);

  return (
    <div className="page">
      <Link href={to('/course')} className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} /> Course</Link>
      <header style={{ display: 'grid', gap: 8, margin: '10px 0 22px' }}>
        <p className="t-label">Chapter {view.order}</p>
        <h1 className="t-hero">{view.title}</h1>
        {view.hasContent ? (
          <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
            <div className="goal-bar"><i className={view.learned === view.total ? 'ok' : ''} style={{ width: `${view.pct}%` }} /></div>
            <p className="t-small">{view.learned} of {view.total} topics learned</p>
          </div>
        ) : null}
      </header>

      {!view.hasContent ? (
        <div className="well" style={{ padding: 18 }}>
          <p className="t-body">This chapter’s lessons are in production. They’ll appear here when they’re released.</p>
        </div>
      ) : (
        <div className="stack-lg">
          <section aria-labelledby="lessons-h" style={{ display: 'grid', gap: 10 }}>
            <h2 className="t-label" id="lessons-h">Lessons</h2>
            <ol className="path">
              {lessonList.map((lv) => {
                const isCurrent = current?.lesson.id === lv.lesson.id;
                if (!access.lesson(lv.lesson.id)) {
                  return (
                    <li key={lv.lesson.id} className="path-step new locked-lesson">
                      <Link href={to('/unlock')} className="path-card" aria-label={`Lesson ${lv.lesson.order}, ${lv.lesson.title}: locked. See what unlocks it`}>
                        <span className="path-node" aria-hidden><Lock size={15} /></span>
                        <span className="grow">
                          <span className="title">Lesson {lv.lesson.order} · {lv.lesson.title}</span>
                          <span className="sub">{lv.total} topics · in the full course</span>
                        </span>
                        <ChevronRight className="chev" size={20} aria-hidden />
                      </Link>
                    </li>
                  );
                }
                const sub = lv.state === 'new' ? `${lv.total} topics` : lv.state === 'part' ? `${lv.learned} of ${lv.total} topics` : `All ${lv.total} topics learned`;
                const body = (
                  <>
                    <span className="path-node" aria-hidden>{lv.state === 'done' ? <Check size={16} strokeWidth={3} /> : lv.lesson.order}</span>
                    <span className="grow">
                      <span className="title">Lesson {lv.lesson.order} · {lv.lesson.title}</span>
                      <span className="path-bar" aria-hidden><i style={{ width: `${(100 * lv.learned) / Math.max(1, lv.total)}%` }} /></span>
                      <span className="sub">{sub}</span>
                    </span>
                  </>
                );
                return (
                  <li key={lv.lesson.id} className={`path-step ${lv.state} ${isCurrent ? 'current' : ''}`}>
                    {isCurrent ? (
                      <div className="path-card path-current">
                        <div className="path-row">{body}</div>
                        {lv.state === 'part' && lv.nextBeatId ? <p className="t-small path-note">Next: {beatText(lv.nextBeatId)?.title}</p> : null}
                        <Link href={to(`/session?lesson=${lv.lesson.id}`)} className="btn btn-primary btn-block">{lv.state === 'new' ? 'Start lesson' : 'Resume lesson'} <ArrowRight size={19} /></Link>
                      </div>
                    ) : (
                      <Link href={to(`/session?lesson=${lv.lesson.id}`)} className="path-card">
                        {body}
                        <ChevronRight className="chev" size={20} aria-hidden />
                      </Link>
                    )}
                  </li>
                );
              })}
              <li id="exam" className={`path-step exam ${exam.ready ? 'ready' : 'locked'} ${examIsNext ? 'current' : ''}`}>
                <div className={`path-card ${examIsNext ? 'path-current' : ''}`}>
                  <div className="path-row">
                    <span className="path-node" aria-hidden>{exam.ready ? <ClipboardCheck size={16} /> : <Lock size={15} />}</span>
                    <span className="grow">
                      <span className="title">Chapter exam</span>
                      <span className="sub">
                        {!exam.ready
                          ? `Opens when every lesson is done`
                          : exam.best === null
                            ? `${exam.questions} questions · ${exam.minutes} min`
                            : `Best ${exam.best}%${exam.best >= PASS ? ' · pass' : ` · ${PASS}% passes`}`}
                      </span>
                    </span>
                    {exam.ready && !exam.active && !examIsNext ? (
                      <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirm(true)}>Retake</button>
                    ) : null}
                  </div>
                  {examIsNext ? (
                    exam.active ? (
                      <Link href={to('/exam')} className="btn btn-primary btn-block">Finish {examName(progress, exam.active)} first <ArrowRight size={19} /></Link>
                    ) : (
                      <button type="button" className="btn btn-primary btn-block" onClick={() => setConfirm(true)}>{exam.best === null ? 'Take the chapter exam' : 'Retake the chapter exam'} <ArrowRight size={19} /></button>
                    )
                  ) : null}
                </div>
              </li>
            </ol>
          </section>

          <section aria-labelledby="qs-h" style={{ display: 'grid', gap: 10 }}>
            <h2 className="t-label" id="qs-h">Questions</h2>
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {practice ? (
                <Link href={to(`/session?practice=${id}`)} className="row">
                  <span className="grow"><span className="title">Practise</span><span className="sub">{practice} question{practice === 1 ? '' : 's'} on the topics you’ve learned</span></span>
                  <ChevronRight className="chev" size={20} aria-hidden />
                </Link>
              ) : (
                <div className="row">
                  <span className="grow"><span className="title t-ink-3">Practise</span><span className="sub">Opens once you’ve learned a topic</span></span>
                </div>
              )}
              {review.due ? (
                <Link href={to(`/session?review=due&chapter=${id}`)} className="row">
                  <span className="grow"><span className="title">Review</span><span className="sub">Wrong answers due back today</span></span>
                  <span className="badge badge-row" aria-hidden>{review.due}</span>
                  <ChevronRight className="chev" size={20} aria-hidden />
                </Link>
              ) : (
                <div className="row">
                  <span className="grow">
                    <span className="title t-ink-3">Review</span>
                    <span className="sub">{review.waiting ? `Nothing due · ${review.waiting} wrong answer${review.waiting === 1 ? '' : 's'} back ${fmtDay(review.nextAt!)}` : 'Wrong answers come back here to be baked in'}</span>
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <Confirm
        open={confirm} onOpenChange={setConfirm} title={`Start the ${view.title} chapter exam?`}
        body={`${exam.questions} questions in ${exam.minutes} minutes. No answers until you submit; ${PASS}% passes. The clock keeps running if you leave, and your answers are saved as you go.`}
        confirm="Start the clock" onConfirm={() => void startExam()}
      />
    </div>
  );
}
