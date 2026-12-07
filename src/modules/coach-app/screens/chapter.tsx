'use client';
/**
 * One chapter, taught as a course: its lessons in book order (start, resume, or go through
 * again), then the chapter exam once every topic is learned. Below, every topic with its
 * place on the review ladder; open one to read it or learn it on its own.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, ChevronRight, ClipboardCheck, GraduationCap, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BeatStatus } from '@/coach/progress';
import { beatText, course } from '../content';
import { PASS, beatDueAt, beatStatusOf, beatStep, chapterExamInfo, chapterViews, currentLesson, daysUntil, examName, fmtDay, lessonViews, newChapterExam } from '../model';
import { useCoach } from '../provider';
import { Prose } from '../prose';
import { Confirm, LadderMeter, Sheet, StackBar, rungName } from '../ui';

const STATUS: Record<BeatStatus, { label: string; color: string }> = {
  durable: { label: 'Locked in', color: 'var(--ok-fill)' },
  learning: { label: 'Learning', color: 'var(--ink-3)' },
  shaky: { label: 'Needs attention', color: 'var(--warn-fill)' },
  new: { label: 'Not started', color: 'var(--hair)' },
};

function when(at: number | null, now: number): string {
  if (at === null) return '';
  const d = daysUntil(at, now);
  return d <= 0 ? 'due today' : d === 1 ? 'next recall tomorrow' : `next recall ${fmtDay(at)}`;
}

export function Chapter({ id }: { id: string }) {
  const { progress, update, userId, flush } = useCoach();
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const view = useMemo(() => chapterViews(progress, now).find((c) => c.id === id), [progress, now, id]);
  const lessonList = useMemo(() => lessonViews(progress, id, now), [progress, id, now]);
  const current = useMemo(() => currentLesson(progress, id, now), [progress, id, now]);
  const exam = useMemo(() => chapterExamInfo(progress, id), [progress, id]);
  const beats = useMemo(() => course.beats.filter((b) => b.chapterId === id).sort((a, b) => a.order - b.order), [id]);

  if (!view) {
    return (
      <div className="page">
        <h1 className="t-hero">Chapter not found</h1>
        <Link href="/coach" className="btn btn-primary" style={{ marginTop: 16 }}>Back to Today</Link>
      </div>
    );
  }

  const sub = (beatId: string): string => {
    const st = beatStatusOf(progress, beatId, now);
    const trap = progress.state.traps.find((t) => t.beatId === beatId);
    if (trap) return `Missed: comes back ${daysUntil(trap.dueAt, now) <= 0 ? 'today' : daysUntil(trap.dueAt, now) === 1 ? 'tomorrow' : fmtDay(trap.dueAt)}`;
    if (st === 'new') return 'Not started';
    const step = beatStep(progress, beatId) ?? 0;
    return `${STATUS[st].label} · ${rungName(step)} gap · ${when(beatDueAt(progress, beatId), now)}`;
  };

  const startExam = async () => {
    if (busy) return;
    setBusy(true);
    const e = newChapterExam(progress, userId, id, Date.now());
    update((p) => ({ ...p, exams: [...p.exams, e] }));
    await flush();
    router.push('/coach/exam');
  };

  // The one next step in this chapter.
  const allLearned = exam.ready;
  const lead = !current ? null
    : !allLearned
      ? {
        label: `Lesson ${current.lesson.order} of ${lessonList.length}`,
        head: current.lesson.title,
        body: current.state === 'new'
          ? `${current.total} topics, each taught in short steps with a question straight after. Earlier topics come back mixed in, and everything returns for recall on a schedule until it’s locked in.`
          : `${current.learned} of ${current.total} topics learned. Picking up at ${beatText(current.nextBeatId ?? '')?.title ?? 'the next topic'}.`,
        cta: current.state === 'new' ? 'Start lesson' : 'Resume lesson',
        href: `/coach/session?lesson=${current.lesson.id}`,
      }
      : exam.best === null
        ? { label: 'Chapter exam', head: 'Every topic learned. Time for the chapter exam', body: `${exam.questions} questions, one per topic, cold and timed (${exam.minutes} min). Your best score here is your grade for the chapter.`, cta: 'Take the chapter exam', href: null }
        : null;

  const openBeat = open ? beatText(open) : undefined;
  const openStatus = open ? beatStatusOf(progress, open, now) : 'new';
  const openStep = open ? beatStep(progress, open) : null;

  return (
    <div className="page">
      <Link href="/coach" className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} /> Today</Link>
      <header style={{ display: 'grid', gap: 8, margin: '10px 0 20px' }}>
        <p className="t-label">Chapter {view.order}</p>
        <h1 className="t-hero">{view.title}</h1>
      </header>

      {view.hasContent && lead ? (
        <section className="card session-card" aria-labelledby="learn-h" style={{ marginBottom: 14 }}>
          <p className="t-label" id="learn-h" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><GraduationCap size={17} aria-hidden /> {lead.label}</p>
          <h2 className="t-title">{lead.head}</h2>
          <p className="why" style={{ marginTop: 0 }}>{lead.body}</p>
          {lead.href ? (
            <Link href={lead.href} className="btn btn-primary btn-block">{lead.cta} <ArrowRight size={19} /></Link>
          ) : exam.active ? (
            <Link href="/coach/exam" className="btn btn-primary btn-block">Finish {examName(progress, exam.active)} first <ArrowRight size={19} /></Link>
          ) : (
            <button type="button" className="btn btn-primary btn-block" onClick={() => setConfirm(true)}>{lead.cta} <ArrowRight size={19} /></button>
          )}
        </section>
      ) : null}

      {view.hasContent ? (
        <section aria-labelledby="course-h" style={{ display: 'grid', gap: 10, marginBottom: 22 }}>
          <h2 className="t-label" id="course-h">The chapter</h2>
          <ol className="path">
            {lessonList.map((lv) => (
              <li key={lv.lesson.id} className={`path-step ${lv.state}`}>
                <Link href={`/coach/session?lesson=${lv.lesson.id}`} className="path-card">
                  <span className="path-node" aria-hidden>{lv.state === 'done' ? <Check size={16} strokeWidth={3} /> : lv.lesson.order}</span>
                  <span className="grow">
                    <span className="title">Lesson {lv.lesson.order} · {lv.lesson.title}</span>
                    <span className="path-bar" aria-hidden><i style={{ width: `${(100 * lv.learned) / Math.max(1, lv.total)}%` }} /></span>
                    <span className="sub">
                      {lv.state === 'new' ? `${lv.total} topics` : lv.state === 'part' ? `${lv.learned} of ${lv.total} topics · resume` : `All ${lv.total} topics learned${lv.due ? ` · ${lv.due} due for recall` : ' · go through again'}`}
                    </span>
                  </span>
                  <ChevronRight className="chev" size={20} aria-hidden />
                </Link>
              </li>
            ))}
            <li id="exam" className={`path-step exam ${exam.ready ? 'ready' : 'locked'}`}>
              <div className="path-card">
                <span className="path-node" aria-hidden>{exam.ready ? <ClipboardCheck size={16} /> : <Lock size={15} />}</span>
                <span className="grow">
                  <span className="title">Chapter exam</span>
                  <span className="sub">
                    {!exam.ready
                      ? `Unlocks when all ${exam.total} topics are learned (${exam.learned} so far)`
                      : exam.best === null
                        ? `${exam.questions} questions · ${exam.minutes} min · cold and timed`
                        : `Best ${exam.best}%${exam.best >= PASS ? ' · pass' : ` · ${PASS}% passes`} · ${exam.tries} ${exam.tries === 1 ? 'try' : 'tries'}`}
                  </span>
                </span>
                {exam.ready && !exam.active ? (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirm(true)}>{exam.best === null ? 'Start' : 'Retake'}</button>
                ) : null}
              </div>
            </li>
          </ol>
        </section>
      ) : null}

      <section className="card card-pad" style={{ display: 'grid', gap: 12 }}>
        <div className="kv"><span className="k">Locked in</span><span className="v">{view.pct}<small>%</small></span></div>
        <StackBar beats={view.beats} />
        <div className="mix-key" style={{ fontSize: 14 }}>
          <span><i className="dot" style={{ background: 'var(--ok-fill)' }} /><b>{view.beats.durable}</b> locked in</span>
          <span><i className="dot" style={{ background: 'var(--ink-3)' }} /><b>{view.beats.learning}</b> learning</span>
          <span><i className="dot" style={{ background: 'var(--warn-fill)' }} /><b>{view.beats.shaky}</b> need attention</span>
          <span><i className="dot" style={{ background: 'var(--hair)' }} /><b>{view.beats.new}</b> not started</span>
        </div>
        <p className="t-small">A topic locks in once you’ve recalled it after a 1-day gap and again after a 3-day gap. It stays locked in while its recalls are kept up.</p>
        {!view.hasContent ? <p className="t-small">This chapter’s lessons are in production. Read ahead below once they arrive.</p> : null}
      </section>

      <h2 className="t-label" style={{ margin: '26px 0 10px' }}>{beats.length} topics in book order</h2>
      <div className="card rows" style={{ overflow: 'hidden' }}>
        {beats.map((b) => {
          const st = beatStatusOf(progress, b.id, now);
          const t = beatText(b.id);
          return (
            <button key={b.id} type="button" className="row" onClick={() => setOpen(b.id)}>
              <span className="dot" style={{ width: 10, height: 10, background: STATUS[st].color, boxShadow: st === 'new' ? 'inset 0 0 0 1.5px var(--ink-4)' : undefined }} aria-hidden />
              <span className="grow"><span className="title">{t?.title ?? b.id}</span><span className="sub">{sub(b.id)}</span></span>
              <ChevronRight className="chev" size={20} aria-hidden />
            </button>
          );
        })}
      </div>

      <Confirm
        open={confirm} onOpenChange={setConfirm} title={`Start the ${view.title} chapter exam?`}
        body={`${exam.questions} questions in ${exam.minutes} minutes, one per topic. No answers until you submit; ${PASS}% passes. The clock keeps running if you leave, and your answers are saved as you go.`}
        confirm="Start the clock" onConfirm={() => void startExam()}
      />

      {openBeat && open ? (
        <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)} label={`${view.title} · ${STATUS[openStatus].label}`} title={openBeat.title}>
          {openStep !== null ? (
            <div className="well" style={{ padding: 14, display: 'grid', gap: 10, marginBottom: 18 }}>
              <div className="kv"><span className="t-small" style={{ fontWeight: 700, color: 'var(--ink)' }}>Review gap: {rungName(openStep)}</span><span className="t-small">{when(beatDueAt(progress, open), now)}</span></div>
              <LadderMeter step={openStep} />
            </div>
          ) : null}
          <Prose beat={openBeat} />
          <div className="sheet-dock">
            {openStatus === 'new' ? (
              <Link href={`/coach/session?learn=topic&id=${open}`} className="btn btn-primary btn-block">Learn this topic <ArrowRight size={19} /></Link>
            ) : (
              <Link href={`/coach/session?learn=topic&id=${open}`} className="btn btn-primary btn-block">Go through it again <ArrowRight size={19} /></Link>
            )}
            <p className="t-small" style={{ textAlign: 'center' }}>
              {openStatus === 'new' ? 'A short lesson, then a question on it. It joins your review schedule from there.' : 'Recall it first, read it again, then one more question.'}
            </p>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
