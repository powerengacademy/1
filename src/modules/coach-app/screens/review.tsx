'use client';
/**
 * Review: redo what you missed (founder direction 2026-12-07). One list, every question whose
 * last answer was wrong, from sessions and mock exams alike; narrow it to a chapter or one of
 * its topics if you want, then redo. Get one right and it leaves the list.
 */
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { beatText } from '../content';
import { missTree } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Review() {
  const { progress } = useCoach();
  const tree = useMemo(() => missTree(progress), [progress]);
  const [chapterId, setChapterId] = useState('');
  const [beatId, setBeatId] = useState('');

  const total = tree.reduce((n, c) => n + c.count, 0);
  // A chapter or topic that has just been cleared drops out of the choices.
  const chapter = tree.find((c) => c.chapterId === chapterId) ?? null;
  const topic = chapter?.topics.find((t) => t.beatId === beatId) ?? null;
  const count = topic?.count ?? chapter?.count ?? total;
  const topicTitle = (id: string) => beatText(id)?.title ?? id;
  const href = topic ? `/coach/session?review=missed&topic=${topic.beatId}`
    : chapter ? `/coach/session?review=missed&chapter=${chapter.chapterId}`
      : '/coach/session?review=missed';
  const scopeLabel = topic ? topicTitle(topic.beatId) : chapter ? chapter.title : null;

  return (
    <div className="page">
      <PageHead title="Review" label="Redo what you missed" />
      {total ? (
        <section className="card card-pad redo" aria-labelledby="redo-h">
          <div className="redo-count">
            <span className="num">{count}</span>
            <h2 id="redo-h">
              {count === 1 ? 'question to redo' : 'questions to redo'}
              {scopeLabel ? <span className="t-small">in {scopeLabel}</span> : null}
            </h2>
          </div>
          <p className="t-small">Your last answer to each was wrong, in a session or a mock exam. Get one right and it leaves the list; miss it again and it stays.</p>

          <div className="narrow" role="group" aria-label="Narrow down">
            <label className="field">
              <span className="t-label">Chapter</span>
              <span className="select-wrap">
                <select className="select" value={chapter?.chapterId ?? ''} onChange={(e) => { setChapterId(e.target.value); setBeatId(''); }}>
                  <option value="">All chapters · {total}</option>
                  {tree.map((c) => <option key={c.chapterId} value={c.chapterId}>{c.title} · {c.count}</option>)}
                </select>
                <ChevronDown size={18} aria-hidden />
              </span>
            </label>
            <label className="field">
              <span className="t-label">Topic</span>
              <span className="select-wrap">
                <select className="select" value={topic?.beatId ?? ''} onChange={(e) => setBeatId(e.target.value)} disabled={!chapter}>
                  <option value="">{chapter ? `All topics · ${chapter.count}` : 'Pick a chapter first'}</option>
                  {chapter?.topics.map((t) => <option key={t.beatId} value={t.beatId}>{topicTitle(t.beatId)} · {t.count}</option>)}
                </select>
                <ChevronDown size={18} aria-hidden />
              </span>
            </label>
          </div>

          <Link href={href} className="btn btn-primary btn-block">Redo {plural(count, 'miss', 'misses')} <ArrowRight size={19} /></Link>
          <p className="t-small redo-note">Oldest miss first, never two from the same topic in a row. The lesson is a tap away on every question.</p>
        </section>
      ) : (
        <section className="card card-pad redo" aria-labelledby="redo-h">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <CheckCircle2 size={28} color="var(--ok)" aria-hidden />
            <h2 className="t-title" id="redo-h">Nothing to redo</h2>
          </div>
          <p className="t-body">Your last answer to every question you’ve met was right. Anything you miss in a session or a mock exam lands here.</p>
          <Link href="/coach/exams" className="btn btn-quiet btn-block">Take a mock exam</Link>
        </section>
      )}
    </div>
  );
}
