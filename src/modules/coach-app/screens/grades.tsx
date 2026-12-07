'use client';
/**
 * Grades (founder direction 2026-12-07): two numbers, each with a plain bar and one sentence.
 *  - GRADE: the best attempt at every question, exams included, weighted by the paper.
 *    What you've shown you know. It never goes down.
 *  - RETENTION: what you'd still recall a week from now, read on the learner's own calibrated
 *    forgetting curve. What will still be there. It's the number the sessions work on.
 * Then exam results, and both numbers by chapter.
 */
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CALIBRATION_MIN, PASS, bestGrade, chapterRetention, chapterViews, fmtDate, retention, type Calibration } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';

function Bar({ pct, label, tone }: { pct: number; label: string; tone?: 'ok' }) {
  return (
    <div className="g-bar" role="img" aria-label={label}>
      <i className={tone ?? ''} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

function calibrationNote(c: Calibration): string {
  if (c.n < CALIBRATION_MIN) {
    return `For now it uses the standard forgetting curve. After ${CALIBRATION_MIN} recalls spaced a day or more apart (you have ${c.n}), it fits the curve to your own memory.`;
  }
  const obs = Math.round(c.observed * 100);
  const exp = Math.round(c.expected * 100);
  const tail = c.k > 1.08 ? `so it treats your memory as lasting about ${c.k.toFixed(1)}× longer than standard.`
    : c.k < 0.92 ? `so it treats your memory as fading faster than standard (lasting about ${c.k.toFixed(1)}× as long).`
      : 'which matches the standard curve.';
  return `It’s fitted to your own memory: on your ${c.n} spaced recalls you got ${obs}% right where the standard curve expected ${exp}%, ${tail}`;
}

export function Grades() {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const views = useMemo(() => chapterViews(progress, now), [progress, now]);
  const r = useMemo(() => retention(progress, now), [progress, now]);
  const grade = useMemo(() => bestGrade(progress), [progress]);
  const exams = progress.exams.filter((e) => e.finishedAt).sort((a, b) => b.number - a.number);
  const live = views.filter((v) => v.hasContent);
  const best = exams.reduce<number | null>((m, e) => (e.score === null ? m : Math.max(m ?? 0, e.score)), null);
  const passed = grade.pct >= PASS;

  return (
    <div className="page">
      <PageHead title="Grades" label="Where you stand" />
      <div className="stack-lg">
        <div className="score-pair">
          <section className="card card-pad score-tile" aria-labelledby="grade-h">
            <h2 className="t-label" id="grade-h">Grade</h2>
            <p className="score-big num">{grade.pct}<small>%</small></p>
            <Bar pct={grade.pct} tone={passed ? 'ok' : undefined} label={`Grade ${grade.pct}%`} />
            <p className="score-lede">What you’ve shown you know.</p>
            <p className="t-small">
              Your best answer on every question so far, exams included. Topics that carry more marks on the exam count for more.
              {' '}{grade.right} of {grade.pool} questions answered right at least once. The pass mark is {PASS}%.
            </p>
          </section>
          <section className="card card-pad score-tile" aria-labelledby="ret-h">
            <h2 className="t-label" id="ret-h">Retention</h2>
            <p className="score-big num">{r.pct}<small>%</small></p>
            <Bar pct={r.pct} label={`Retention ${r.pct}%`} />
            <p className="score-lede">What will still be there in a week.</p>
            <p className="t-small">
              How much of the material you’d still recall a week from now if you stopped studying today. Your sessions raise it; time away lowers it.
            </p>
            <details className="g-more">
              <summary>How it’s worked out <ChevronDown size={16} aria-hidden /></summary>
              <p className="t-small">
                Every topic you’ve learned has a chance of being recalled a week from now. That chance goes up each time you recall the topic after a longer gap (1 day, 3 days, a week, 2 weeks…) and drops while you’re away.
                Retention adds those chances up across the {r.total} facts built so far, weighted the way the exam weights them.
              </p>
              <p className="t-small">{calibrationNote(r.calibration)}</p>
            </details>
          </section>
        </div>

        <section aria-labelledby="ex-h" style={{ display: 'grid', gap: 10 }}>
          <div className="kv"><h2 className="t-label" id="ex-h">Exam results</h2>{best !== null ? <span className="t-small">Best {best}%</span> : null}</div>
          {exams.length ? (
            <div className="card rows" style={{ overflow: 'hidden' }}>
              {exams.slice(0, 5).map((e) => {
                const pass = (e.score ?? 0) >= PASS;
                return (
                  <Link key={e.id} href={`/coach/exams/${e.id}`} className="row" style={{ minHeight: 56 }}>
                    <span className="num" style={{ font: '700 22px/1 var(--display)', width: 50 }}>{e.score}<span style={{ fontSize: 13, color: 'var(--ink-3)' }}>%</span></span>
                    <span className="grow"><span className="title" style={{ fontSize: 16 }}>Exam {e.number}</span><span className="sub">{fmtDate(e.finishedAt!)}</span></span>
                    <span className={`chip ${pass ? 'chip-ok' : 'chip-bad'}`}>{pass ? 'Pass' : `Below ${PASS}`}</span>
                    <ChevronRight className="chev" size={20} aria-hidden />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="well" style={{ padding: 16, display: 'grid', gap: 10 }}>
              <p className="t-body">No exams yet. They count toward your grade once you’ve sat one.</p>
              <Link href="/coach/exams" className="btn btn-quiet" style={{ justifySelf: 'start' }}>Go to Exams</Link>
            </div>
          )}
        </section>

        <section aria-labelledby="ch-g" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ch-g">By chapter</h2>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            {live.map((v) => {
              const g = grade.chapters.find((c) => c.chapterId === v.id);
              const ret = chapterRetention(progress, v.id, now, r.calibration.k) ?? 0;
              const gp = g?.pct ?? 0;
              return (
                <Link key={v.id} href={`/coach/chapters/${v.id}`} className="row g-row">
                  <span className="grow" style={{ display: 'grid', gap: 10 }}>
                    <span className="title" style={{ fontSize: 16 }}>{v.title}</span>
                    <span className="g-pair">
                      <span className="g-cell"><span className="t-small">Grade</span><b className="num">{gp}%</b><Bar pct={gp} tone={gp >= PASS ? 'ok' : undefined} label={`Grade ${gp}%`} /></span>
                      <span className="g-cell"><span className="t-small">Retention</span><b className="num">{ret}%</b><Bar pct={ret} label={`Retention ${ret}%`} /></span>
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
