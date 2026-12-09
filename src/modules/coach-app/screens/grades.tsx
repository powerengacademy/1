'use client';
/**
 * Grades (founder direction 2026-12-07): two numbers, each with a plain bar and one sentence.
 *  - GRADE: the average of your best score on each chapter exam (weighted by the marks each
 *    chapter carries). It never goes down.
 *  - LOCKED IN: the facts of topics you've learned that have no wrong answer still being baked
 *    in (a wrong answer marks a weak concept until Review bakes it in).
 * Then exam results, and both numbers by chapter.
 */
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { PASS, bestGrade, chapterViews, examName, fmtDate, lockedIn } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';
import { useTo } from '../paper-provider';

function Bar({ pct, label, tone }: { pct: number; label: string; tone?: 'ok' }) {
  return (
    <div className="g-bar" role="img" aria-label={label}>
      <i className={tone ?? ''} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

export function Grades() {
  const to = useTo();
  const { progress } = useCoach();
  const views = useMemo(() => chapterViews(progress), [progress]);
  const grade = useMemo(() => bestGrade(progress), [progress]);
  const lock = lockedIn(views);
  const lockPct = lock.facts ? Math.round((100 * lock.locked) / lock.facts) : 0;
  const exams = progress.exams.filter((e) => e.finishedAt).sort((a, b) => b.number - a.number);
  const live = views.filter((v) => v.hasContent);
  const best = exams.reduce<number | null>((m, e) => (e.score === null ? m : Math.max(m ?? 0, e.score)), null);
  const passed = grade.pct !== null && grade.pct >= PASS;

  return (
    <div className="page">
      <PageHead title="Grades" label="Where you stand" />
      <div className="stack-lg">
        <div className="score-pair">
          <section className="card card-pad score-tile" aria-labelledby="grade-h">
            <h2 className="t-label" id="grade-h">Grade</h2>
            <p className="score-big num">{grade.pct ?? '—'}{grade.pct !== null ? <small>%</small> : null}</p>
            <Bar pct={grade.pct ?? 0} tone={passed ? 'ok' : undefined} label={grade.pct === null ? 'No grade yet' : `Grade ${grade.pct}%`} />
            <p className="t-small">{grade.pct === null ? 'Your average best score on chapter exams. Finish a chapter’s lessons to take its exam.' : 'Your average best score on chapter exams.'}</p>
          </section>
          <section className="card card-pad score-tile" aria-labelledby="lock-h">
            <h2 className="t-label" id="lock-h">Facts locked in</h2>
            <p className="score-big num">{lock.locked}<small> / {lock.facts}</small></p>
            <Bar pct={lockPct} tone={lockPct === 100 ? 'ok' : undefined} label={`${lock.locked} of ${lock.facts} facts locked in`} />
            <p className="t-small">Facts in topics you’ve learned, with no wrong answer still being baked in.</p>
          </section>
        </div>

        <section aria-labelledby="ex-h" style={{ display: 'grid', gap: 10 }}>
          <div className="kv"><h2 className="t-label" id="ex-h">Exam results</h2>{best !== null ? <span className="t-small">Best {best}%</span> : null}</div>
          {exams.length ? (
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {exams.slice(0, 5).map((e) => {
                const pass = (e.score ?? 0) >= PASS;
                return (
                  <Link key={e.id} href={to(`/exams/${e.id}`)} className="row" style={{ minHeight: 56 }}>
                    <span className="num" style={{ font: '700 22px/1 var(--display)', width: 50 }}>{e.score}<span style={{ fontSize: 13, color: 'var(--ink-3)' }}>%</span></span>
                    <span className="grow"><span className="title" style={{ fontSize: 16 }}>{examName(progress, e)}</span><span className="sub">{fmtDate(e.finishedAt!)}</span></span>
                    <span className={`chip ${pass ? 'chip-ok' : 'chip-bad'}`}>{pass ? 'Pass' : `Below ${PASS}`}</span>
                    <ChevronRight className="chev" size={20} aria-hidden />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="well" style={{ padding: 16, display: 'grid', gap: 10 }}>
              <p className="t-body">No exams yet. Finish a chapter’s lessons to take its exam.</p>
            </div>
          )}
        </section>

        <section aria-labelledby="ch-g" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ch-g">By chapter</h2>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            {live.map((v) => {
              const g = grade.chapters.find((c) => c.chapterId === v.id);
              const lp = v.facts ? Math.round((100 * v.factsLocked) / v.facts) : 0;
              const gp = g?.pct ?? null;
              return (
                <Link key={v.id} href={to(`/chapters/${v.id}`)} className="row g-row">
                  <span className="grow" style={{ display: 'grid', gap: 10 }}>
                    <span className="title" style={{ fontSize: 16 }}>{v.title}</span>
                    <span className="g-pair">
                      <span className="g-cell"><span className="t-small">Grade</span><b className="num">{gp === null ? '—' : `${gp}%`}</b><Bar pct={gp ?? 0} tone={gp !== null && gp >= PASS ? 'ok' : undefined} label={gp === null ? 'No chapter exam yet' : `Grade ${gp}%`} /></span>
                      <span className="g-cell"><span className="t-small">Locked in</span><b className="num">{v.factsLocked}/{v.facts}</b><Bar pct={lp} label={`${v.factsLocked} of ${v.facts} facts locked in`} /></span>
                    </span>
                  </span>
                  <ChevronRight className="chev" size={20} aria-hidden />
                </Link>
              );
            })}
          </div>
          <p className="t-small">{live.length} of {views.length} chapters are built so far. The rest appear here as they’re released, and both numbers cover only what’s built.</p>
        </section>
      </div>
    </div>
  );
}
