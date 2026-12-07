'use client';
/** One chapter: its make-up, every topic in book order with its state, read any topic any time. */
import Link from 'next/link';
import { ArrowLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BeatStatus } from '@/coach/progress';
import { beatText, course } from '../content';
import { beatDueAt, beatStatusOf, chapterViews, daysUntil, fmtDay } from '../model';
import { useCoach } from '../provider';
import { Prose } from '../prose';
import { Sheet, StackBar } from '../ui';

const STATUS: Record<BeatStatus, { label: string; color: string }> = {
  durable: { label: 'Locked in', color: 'var(--ok-fill)' },
  learning: { label: 'Learning', color: 'var(--ink-3)' },
  shaky: { label: 'Needs attention', color: 'var(--warn-fill)' },
  new: { label: 'Not started', color: 'var(--hair)' },
};

export function Chapter({ id }: { id: string }) {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  const view = useMemo(() => chapterViews(progress, now).find((c) => c.id === id), [progress, now, id]);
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
    if (trap) return `Missed: comes back ${daysUntil(trap.dueAt, now) <= 0 ? 'today' : fmtDay(trap.dueAt)}`;
    if (st === 'new') return 'Not started';
    const due = beatDueAt(progress, beatId);
    const d = due ? daysUntil(due, now) : null;
    const when = d === null ? '' : d <= 0 ? 'due now' : d === 1 ? 'next recall tomorrow' : `next recall ${fmtDay(due!)}`;
    return `${STATUS[st].label} · ${when}`;
  };

  const openBeat = open ? beatText(open) : undefined;

  return (
    <div className="page">
      <Link href="/coach" className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} /> Today</Link>
      <header style={{ display: 'grid', gap: 8, margin: '10px 0 20px' }}>
        <p className="t-label">Chapter {view.order}</p>
        <h1 className="t-hero">{view.title}</h1>
      </header>

      <section className="card card-pad" style={{ display: 'grid', gap: 12 }}>
        <div className="kv"><span className="k">Locked in for exam day</span><span className="v">{view.pct}<small>%</small></span></div>
        <StackBar beats={view.beats} />
        <div className="mix-key" style={{ fontSize: 14 }}>
          <span><i className="dot" style={{ background: 'var(--ok-fill)' }} /><b>{view.beats.durable}</b> locked in</span>
          <span><i className="dot" style={{ background: 'var(--ink-3)' }} /><b>{view.beats.learning}</b> learning</span>
          <span><i className="dot" style={{ background: 'var(--warn-fill)' }} /><b>{view.beats.shaky}</b> need attention</span>
          <span><i className="dot" style={{ background: 'var(--hair)' }} /><b>{view.beats.new}</b> not started</span>
        </div>
        {view.hasContent ? (
          <>
            {view.started ? (
              <Link href={`/coach/session?review=chapter&id=${id}`} className="btn btn-primary btn-block" style={{ marginTop: 4 }}>
                <RotateCcw size={18} /> Review this chapter
              </Link>
            ) : (
              <Link href="/coach/session" className="btn btn-primary btn-block" style={{ marginTop: 4 }}>Start learning it</Link>
            )}
            <Link href={`/coach/run?chapter=${id}&from=chapter`} className="btn btn-quiet btn-block">Run every question in it</Link>
          </>
        ) : (
          <p className="t-small">This chapter’s lessons are in production. Read ahead below once they arrive.</p>
        )}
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

      {openBeat && open ? (
        <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)} label={`${view.title} · ${STATUS[beatStatusOf(progress, open, now)].label}`} title={openBeat.title}>
          <Prose beat={openBeat} />
          <div style={{ position: 'sticky', bottom: -28, paddingTop: 16, paddingBottom: 4, background: 'linear-gradient(to top, var(--bg) 75%, transparent)' }}>
            {beatStatusOf(progress, open, now) === 'new' ? (
              <p className="t-small" style={{ textAlign: 'center' }}>This topic comes up in a daily session in book order. Reading it now is fine.</p>
            ) : (
              <Link href={`/coach/session?review=topic&id=${open}`} className="btn btn-primary btn-block">Practise this topic</Link>
            )}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
