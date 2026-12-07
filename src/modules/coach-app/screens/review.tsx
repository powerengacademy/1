'use client';
/** Review: work any chapter or topic on demand, or clear what you've missed. */
import Link from 'next/link';
import { ChevronRight, Layers, RotateCcw, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { recallAt } from '@/coach/fsrs';
import { course } from '../content';
import { chapterViews, missedQuestionIds } from '../model';
import { useCoach } from '../provider';
import { StackBar } from '../ui';
import { PageHead } from './shell';

export function Review() {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const v = useMemo(() => {
    const chapters = chapterViews(progress, now);
    const missed = missedQuestionIds(progress);
    const beatCh = new Map(course.beats.map((b) => [b.id, b.chapterId]));
    const qBeat = new Map(course.questions.map((q) => [q.id, q.beatId]));
    const missedBy = new Map<string, number>();
    for (const id of missed) {
      const ch = beatCh.get(qBeat.get(id) ?? '');
      if (ch) missedBy.set(ch, (missedBy.get(ch) ?? 0) + 1);
    }
    const fadingBy = new Map<string, number>();
    for (const [beatId, m] of Object.entries(progress.state.memory)) {
      if (recallAt(m, now) < 0.85) {
        const ch = beatCh.get(beatId);
        if (ch) fadingBy.set(ch, (fadingBy.get(ch) ?? 0) + 1);
      }
    }
    return { chapters, missed, missedBy, fadingBy };
  }, [progress, now]);

  const started = v.chapters.filter((c) => c.started);
  const notYet = v.chapters.filter((c) => c.hasContent && !c.started);

  return (
    <div className="page">
      <PageHead title="Review" label="Practise on your terms" />
      <div className="stack-lg">
        <section className="card card-pad" style={{ display: 'grid', gap: 12 }} aria-labelledby="missed-h">
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <span style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: v.missed.length ? 'var(--warn-wash)' : 'var(--card-2)', color: v.missed.length ? 'var(--warn)' : 'var(--ink-3)', flex: 'none' }}><Target size={22} /></span>
            <div style={{ display: 'grid', gap: 2 }}>
              <h2 className="t-head" id="missed-h">{v.missed.length ? `${v.missed.length} question${v.missed.length === 1 ? '' : 's'} you missed` : 'No misses to clear'}</h2>
              <p className="t-small">{v.missed.length ? 'Your last answer to each was wrong. Clear them while the reason is fresh.' : 'Every question you’ve answered, your last answer was right.'}</p>
            </div>
          </div>
          {v.missed.length ? <Link href="/coach/session?review=missed" className="btn btn-primary btn-block">Clear my misses</Link> : null}
        </section>

        <Link href="/coach/run?from=review" className="card card-pad run-card">
          <span className="run-ico" aria-hidden><Layers size={22} /></span>
          <span style={{ display: 'grid', gap: 3, flex: 1 }}>
            <span className="t-head" style={{ fontSize: 19 }}>Every question</span>
            <span className="t-small">The whole bank, shuffled and marked as you go. Misses come back until you’ve got them all.</span>
          </span>
          <ChevronRight className="chev" size={20} aria-hidden />
        </Link>

        <section aria-labelledby="ch-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ch-h">By chapter</h2>
          {started.length ? (
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {started.map((c) => {
                const m = v.missedBy.get(c.id) ?? 0;
                const f = v.fadingBy.get(c.id) ?? 0;
                return (
                  <Link key={c.id} href={`/coach/chapters/${c.id}`} className="row">
                    <span className="num t-small" style={{ width: 22 }}>{String(c.order).padStart(2, '0')}</span>
                    <span className="grow">
                      <span className="title">{c.title}</span>
                      <StackBar beats={c.beats} />
                      <span className="sub">{[m ? `${m} missed` : '', f ? `${f} fading` : '', `${c.pct}% locked in`].filter(Boolean).join(' · ')}</span>
                    </span>
                    <ChevronRight className="chev" size={20} aria-hidden />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="well" style={{ padding: 18, display: 'grid', gap: 10 }}>
              <p className="t-body">Chapters appear here once you’ve started them in a daily session.</p>
              <Link href="/coach/session" className="btn btn-quiet" style={{ justifySelf: 'start' }}><RotateCcw size={18} /> Start today’s session</Link>
            </div>
          )}
          {notYet.length ? (
            <p className="t-small">Not started yet: {notYet.map((c) => c.title).join(', ')}. Open {notYet.length === 1 ? 'it' : 'one'} from Today to read ahead.</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
