'use client';
/**
 * Review (founder direction 2026-12-07): only wrong answers, spaced until they're baked in.
 * A wrong answer anywhere (lesson, practice, exam) comes back the next day, then after 3 and
 * 7 days; three right in a row and it's baked in. Narrow today's to a chapter or topic if
 * you want.
 */
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fmtDay, reviewSummary, reviewTree } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';
import { useTo, usePaper } from '../paper-provider';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Review() {
  const { beatText } = usePaper();
  const to = useTo();
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const tree = useMemo(() => reviewTree(progress, now), [progress, now]);
  const summary = useMemo(() => reviewSummary(progress, now), [progress, now]);
  const [chapterId, setChapterId] = useState('');
  const [beatId, setBeatId] = useState('');

  const total = tree.reduce((n, c) => n + c.count, 0);
  // A chapter or topic that has just been cleared drops out of the choices.
  const chapter = tree.find((c) => c.chapterId === chapterId) ?? null;
  const topic = chapter?.topics.find((t) => t.beatId === beatId) ?? null;
  const count = topic?.count ?? chapter?.count ?? total;
  const topicTitle = (id: string) => beatText(id)?.title ?? id;
  const href = topic ? to(`/session?review=due&topic=${topic.beatId}`)
    : chapter ? to(`/session?review=due&chapter=${chapter.chapterId}`)
      : to('/session?review=due');
  const waiting = summary.waiting
    ? `${summary.waiting} more ${summary.waiting === 1 ? 'is' : 'are'} being baked in, next back ${fmtDay(summary.nextAt!)}.`
    : null;
  const scopeLabel = topic ? topicTitle(topic.beatId) : chapter ? chapter.title : null;

  return (
    <div className="page">
      <PageHead title="Review" label="Wrong answers, baked in" />
      {total ? (
        <section className="card card-pad redo" aria-labelledby="redo-h">
          <div className="redo-count">
            <span className="num">{count}</span>
            <h2 id="redo-h">
              {count === 1 ? 'wrong answer due today' : 'wrong answers due today'}
              {scopeLabel ? <span className="t-small">in {scopeLabel}</span> : null}
            </h2>
          </div>
          <p className="t-small">Each comes back the day after you got it wrong, then after 3 and 7 days. Three right in a row and it’s baked in.</p>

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

          <Link href={href} className="btn btn-primary btn-block">Review {plural(count, 'question', 'questions')} <ArrowRight size={19} /></Link>
          {waiting ? <p className="t-small redo-note">{waiting}</p> : null}
        </section>
      ) : (
        <section className="card card-pad redo" aria-labelledby="redo-h">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <CheckCircle2 size={28} color="var(--ok)" aria-hidden />
            <h2 className="t-title" id="redo-h">Nothing due today</h2>
          </div>
          <p className="t-body">{waiting ?? 'Get a question wrong anywhere and it comes back here the next day, then after 3 and 7 days, until it’s baked in.'}</p>
        </section>
      )}
    </div>
  );
}
