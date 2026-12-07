'use client';
/**
 * One chapter. Guided learning comes first (teach → recall → spaced recalls until locked in);
 * practice questions and the every-question run sit underneath as the secondary options.
 * Every topic in book order with its place on the review ladder; open any topic to read it,
 * learn it now, or practise it.
 */
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ChevronRight, GraduationCap, ListChecks, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BeatStatus } from '@/coach/progress';
import { beatText, course } from '../content';
import { beatDueAt, beatStatusOf, beatStep, chapterNext, chapterViews, daysUntil, fmtDay } from '../model';
import { useCoach } from '../provider';
import { Prose } from '../prose';
import { LadderMeter, Sheet, StackBar, rungName } from '../ui';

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
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  const view = useMemo(() => chapterViews(progress, now).find((c) => c.id === id), [progress, now, id]);
  const next = useMemo(() => chapterNext(progress, id, now), [progress, id, now]);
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

  const nextTitle = next.nextTitleId ? beatText(next.nextTitleId)?.title ?? null : null;
  const learned = beats.length - view.beats.new;
  const guide = !next.started
    ? { head: `Start with ${nextTitle ?? 'the first topic'}`, body: 'Each topic is a short lesson, then a question on it straight away. After that it comes back for recall after 1 day, 3 days, a week and longer, until it’s locked in. Miss one and it starts again tomorrow.', cta: 'Start learning' }
    : next.due || nextTitle
      ? {
        head: [next.due ? `${next.due} due for recall` : '', nextTitle ? `${next.due ? 'then' : 'Next:'} ${nextTitle}` : ''].filter(Boolean).join(', '),
        body: next.due ? 'Recalls first, while they’re due, then the next topics in book order.' : 'Everything learned so far is on schedule. On to the next topics in book order.',
        cta: 'Continue learning',
      }
      : { head: `All ${learned} topics learned, nothing due`, body: 'Each topic comes back on its own schedule. You can recall the weakest ones early. That won’t lengthen their gaps, but a miss still sends a topic back to tomorrow.', cta: 'Recall the weakest topics' };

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

      {view.hasContent ? (
        <section className="card session-card" aria-labelledby="learn-h" style={{ marginBottom: 14 }}>
          <p className="t-label" id="learn-h" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><GraduationCap size={17} aria-hidden /> Guided learning</p>
          <h2 className="t-title">{guide.head}</h2>
          <p className="why" style={{ marginTop: 0 }}>{guide.body}</p>
          <Link href={`/coach/session?learn=chapter&id=${id}`} className="btn btn-primary btn-block">{guide.cta} <ArrowRight size={19} /></Link>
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

      {view.hasContent ? (
        <div className="practice-row">
          {view.started ? (
            <Link href={`/coach/session?review=chapter&id=${id}`} className="btn btn-quiet"><ListChecks size={18} aria-hidden /> Practice questions</Link>
          ) : null}
          <Link href={`/coach/run?chapter=${id}&from=chapter`} className="btn btn-quiet"><Zap size={18} aria-hidden /> Every question</Link>
        </div>
      ) : null}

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
              <>
                <Link href={`/coach/session?learn=topic&id=${open}`} className="btn btn-primary btn-block">Go through it again <ArrowRight size={19} /></Link>
                <Link href={`/coach/session?review=topic&id=${open}`} className="btn btn-quiet btn-block">Practise its questions</Link>
              </>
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
