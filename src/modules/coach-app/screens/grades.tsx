'use client';
/**
 * Grades: exam scores against the pass line, and per chapter: the last exam and first-try
 * accuracy in practice (cold reads only; re-answers you've just seen don't count).
 */
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { questionText } from '../content';
import { PASS, chapterViews, fmtDate, grades } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';

const correctOf = (id: string) => questionText(id)?.correct;

function ScoreChart({ points }: { points: { n: number; score: number; at: number }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const H = 200;
  const pad = { l: 34, r: 14, t: 14, b: 26 };
  const x = (i: number) => pad.l + (points.length === 1 ? (w - pad.l - pad.r) / 2 : (i * (w - pad.l - pad.r)) / (points.length - 1));
  const y = (s: number) => pad.t + ((100 - s) * (H - pad.t - pad.b)) / 100;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(' ');
  return (
    <div className="chart" ref={box} role="img" aria-label={`Exam scores: ${points.map((p) => `exam ${p.n} ${p.score}%`).join(', ')}. Pass mark ${PASS}%.`}>
      <svg viewBox={`0 0 ${w} ${H}`} preserveAspectRatio="none">
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} stroke="var(--hair-2)" />
            <text x={pad.l - 8} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--ink-3)" fontFamily="var(--data)">{g}</text>
          </g>
        ))}
        <line x1={pad.l} x2={w - pad.r} y1={y(PASS)} y2={y(PASS)} stroke="var(--ink)" strokeDasharray="4 4" />
        <text x={w - pad.r} y={y(PASS) - 6} textAnchor="end" fontSize="11" fill="var(--ink-2)" fontFamily="var(--data)">pass {PASS}</text>
        {points.length > 1 ? <path d={path} fill="none" stroke="var(--act)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {points.map((p, i) => (
          <g key={p.n}>
            <circle cx={x(i)} cy={y(p.score)} r="5.5" fill={p.score >= PASS ? 'var(--ok-fill)' : 'var(--card)'} stroke={p.score >= PASS ? 'var(--ok-fill)' : 'var(--ink-2)'} strokeWidth="2.5" />
            <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--ink-3)" fontFamily="var(--data)">#{p.n}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Grades() {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const g = useMemo(() => grades(progress, correctOf, now), [progress, now]);
  const views = useMemo(() => chapterViews(progress, now), [progress, now]);
  const exams = progress.exams.filter((e) => e.finishedAt).sort((a, b) => a.number - b.number);
  const points = exams.map((e) => ({ n: e.number, score: e.score ?? 0, at: e.finishedAt! }));
  const last = points.at(-1);
  const withContent = new Set(views.filter((v) => v.hasContent).map((v) => v.id));

  return (
    <div className="page">
      <PageHead title="Grades" label="Measured cold" />
      <div className="stack-lg">
        <section className="card card-pad" style={{ display: 'grid', gap: 12 }} aria-labelledby="ex-h">
          <div className="kv">
            <h2 className="t-label" id="ex-h">Exam scores</h2>
            {last ? <span className="t-small">Latest: <b className="t-ink">{last.score}%</b> · {fmtDate(last.at)}</span> : null}
          </div>
          {points.length ? (
            <ScoreChart points={points} />
          ) : (
            <div style={{ display: 'grid', gap: 12, padding: '8px 0' }}>
              <p className="t-body">No exams yet. Your first one sets the baseline that every later score is read against.</p>
              <Link href="/coach/exams" className="btn btn-quiet" style={{ justifySelf: 'start' }}>Go to Exams</Link>
            </div>
          )}
        </section>

        <section aria-labelledby="ch-g" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ch-g">By chapter</h2>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="row" style={{ minHeight: 40, paddingTop: 10, paddingBottom: 8 }}>
              <span className="grow t-label" style={{ fontSize: 11.5 }}>Chapter</span>
              <span className="t-label" style={{ fontSize: 11.5, width: 64, textAlign: 'right' }}>Exam</span>
              <span className="t-label" style={{ fontSize: 11.5, width: 84, textAlign: 'right' }}>First try</span>
            </div>
            <div className="rows">
              {g.chapters.map((c) => {
                const live = withContent.has(c.chapterId);
                return (
                  <div key={c.chapterId} className="row" style={{ minHeight: 50, opacity: live ? 1 : 0.5 }}>
                    <span className="grow"><span className="title" style={{ fontSize: 15.5 }}>{c.title}</span>{live && c.coldAccuracy === null && c.coldAnswers > 0 ? <span className="sub">{5 - c.coldAnswers} more first-try answers to grade</span> : null}</span>
                    <span className="num" style={{ width: 64, textAlign: 'right', fontWeight: 600, color: c.lastMock === null ? 'var(--ink-4)' : c.lastMock >= PASS ? 'var(--ok)' : 'var(--warn)' }}>{c.lastMock === null ? '—' : `${Math.round(c.lastMock)}%`}</span>
                    <span className="num" style={{ width: 84, textAlign: 'right', fontWeight: 600, color: c.coldAccuracy === null ? 'var(--ink-4)' : 'var(--ink)' }}>{c.coldAccuracy === null ? '—' : `${Math.round(c.coldAccuracy)}%`}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="t-small"><b className="t-ink">First try</b> counts only questions you hadn’t seen in 30 days, over the last 60 days, so it reflects what you’d do on the paper, not what you’ve just been shown. It needs 5 such answers per chapter.</p>
        </section>
      </div>
    </div>
  );
}
