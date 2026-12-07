'use client';
/**
 * Grades. The chart is points RETAINED over time (founder rule 2026-12-07) against a pass
 * line set at 1.5× the core ideas a 65% rests on. Below it: exam results, and per chapter
 * the last exam and first-try accuracy in practice (cold reads only).
 */
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { questionText } from '../content';
import { CORE_SHARE, PASS, PASS_LINE_FACTOR, PASS_LINE_SHARE, chapterViews, fmtDate, grades, retention, type Retention } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';

const correctOf = (id: string) => questionText(id)?.correct;
const short = (at: number) => new Date(at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });

function RetentionChart({ r, examAt }: { r: Retention; examAt: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const H = 220;
  const pad = { l: 34, r: 16, t: 18, b: 30 };
  const first = r.series[0]?.at ?? r.now;
  const t0 = Math.min(first, r.now) - 6 * 3600_000;
  // The x-axis runs to exam day, so the runway ahead is visible.
  const t1 = Math.max(r.now, examAt ?? 0, t0 + 7 * 86_400_000);
  const yMax = Math.max(1, r.total);
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + ((yMax - v) / yMax) * (H - pad.t - pad.b);
  const pts = r.series;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)},${y(p.points).toFixed(1)}`).join(' ');
  const area = pts.length > 1 ? `${path} L${x(pts.at(-1)!.at).toFixed(1)},${y(0)} L${x(pts[0]!.at).toFixed(1)},${y(0)} Z` : '';
  const last = pts.at(-1);
  const h = hover !== null ? pts[hover] : null;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pts.length) return;
    const bx = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - bx.left;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(x(pts[i]!.at) - px) < Math.abs(x(pts[best]!.at) - px)) best = i;
    setHover(Math.abs(x(pts[best]!.at) - px) < 60 ? best : null);
  };

  const label = pts.length
    ? `Points retained over time: ${pts.map((p) => `${short(p.at)} ${Math.round(p.points)}`).join(', ')}. Pass line ${r.line} of ${r.total}.`
    : `No answers yet. Pass line ${r.line} of ${r.total} points.`;

  return (
    <div className="chart" ref={box} style={{ height: H }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${w} ${H}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="cx-ret-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--act)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--act)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, Math.round(yMax / 2), yMax].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} stroke="var(--hair-2)" />
            <text x={pad.l - 8} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--ink-3)" fontFamily="var(--data)">{g}</text>
          </g>
        ))}
        {/* pass line */}
        <line x1={pad.l} x2={w - pad.r} y1={y(r.line)} y2={y(r.line)} stroke="var(--ink)" strokeDasharray="5 4" strokeWidth="1.5" />
        <text x={w - pad.r} y={y(r.line) - 7} textAnchor="end" fontSize="11.5" fontWeight="600" fill="var(--ink)" fontFamily="var(--data)">pass line {r.line}</text>
        {/* today and exam day */}
        <line x1={x(r.now)} x2={x(r.now)} y1={pad.t} y2={y(0)} stroke="var(--hair)" />
        <text x={x(r.now)} y={H - 8} textAnchor={x(r.now) - pad.l < 30 ? 'start' : 'middle'} fontSize="11" fill="var(--ink-2)" fontFamily="var(--data)">Today</text>
        {examAt && examAt > r.now ? (
          <>
            <line x1={x(examAt)} x2={x(examAt)} y1={pad.t} y2={y(0)} stroke="var(--ink-3)" strokeDasharray="2 3" />
            <text x={w - pad.r} y={H - 8} textAnchor="end" fontSize="11" fill="var(--ink-2)" fontFamily="var(--data)">Exam {short(examAt)}</text>
          </>
        ) : null}
        {pts.length > 1 && x(r.now) - x(t0) > 90 ? <text x={pad.l} y={H - 8} fontSize="11" fill="var(--ink-3)" fontFamily="var(--data)">{short(first)}</text> : null}
        {area ? <path d={area} fill="url(#cx-ret-fill)" /> : null}
        {pts.length > 1 ? <path d={path} fill="none" stroke="var(--act)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {last ? <circle cx={x(last.at)} cy={y(last.points)} r="5" fill={last.points >= r.line ? 'var(--ok-fill)' : 'var(--act)'} stroke="var(--card)" strokeWidth="2" /> : null}
        {h ? (
          <g pointerEvents="none">
            <line x1={x(h.at)} x2={x(h.at)} y1={pad.t} y2={y(0)} stroke="var(--ink-3)" />
            <circle cx={x(h.at)} cy={y(h.points)} r="5" fill="var(--act)" stroke="var(--card)" strokeWidth="2" />
          </g>
        ) : null}
      </svg>
      {h ? (
        <div className="chart-tip" style={{ left: Math.min(Math.max(x(h.at), 70), w - 70), top: Math.max(0, y(h.points) - 54) }}>
          <b className="num">{Math.round(h.points)}</b> points · {short(h.at)}
        </div>
      ) : null}
    </div>
  );
}

export function Grades() {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const g = useMemo(() => grades(progress, correctOf, now), [progress, now]);
  const views = useMemo(() => chapterViews(progress, now), [progress, now]);
  const r = useMemo(() => retention(progress, now), [progress, now]);
  const exams = progress.exams.filter((e) => e.finishedAt).sort((a, b) => b.number - a.number);
  const withContent = new Set(views.filter((v) => v.hasContent).map((v) => v.id));
  const nowPts = Math.round(r.series.at(-1)?.points ?? 0);
  const toGo = Math.max(0, r.line - nowPts);
  const builtChapters = views.filter((v) => v.hasContent).map((v) => v.title);

  return (
    <div className="page">
      <PageHead title="Grades" label="Measured, not guessed" />
      <div className="stack-lg">
        <section className="card card-pad" style={{ display: 'grid', gap: 14 }} aria-labelledby="ret-h">
          <div className="kv" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gap: 6 }}>
              <h2 className="t-label" id="ret-h">Points retained</h2>
              <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="num" style={{ font: '700 44px/.9 var(--display)', letterSpacing: '-.02em' }}>{nowPts}</span>
                <span className="t-small" style={{ fontSize: 15 }}>of {r.total}</span>
              </p>
            </div>
            <span className={`chip ${toGo ? 'chip-plain' : 'chip-ok'}`} style={{ marginTop: 2 }}>{toGo ? `${toGo} to the pass line` : 'Above the pass line'}</span>
          </div>
          <RetentionChart r={r} examAt={progress.state.examAt} />
          <p className="t-small">
            A point counts once you’d still recall it a week from now without looking. One right answer usually isn’t enough: it takes a spaced recall, and points drop off again as they fade.
            Scoring {PASS}% takes about {Math.round(CORE_SHARE * 100)}% of the exam-weighted points (you’d guess some of the rest on a four-option paper).
            The pass line asks for {PASS_LINE_FACTOR}× that: {Math.round(PASS_LINE_SHARE * 100)}%, so a bad day still passes.
            It counts the {r.total} points in the chapters built so far ({builtChapters.join(', ')}) and rises as chapters are added.
          </p>
        </section>

        <section aria-labelledby="ex-h" style={{ display: 'grid', gap: 10 }}>
          <h2 className="t-label" id="ex-h">Exam results</h2>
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
              <p className="t-body">No exams yet. Your first one sets the baseline every later score is read against.</p>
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
                    <span className="grow"><span className="title" style={{ fontSize: 15.5 }}>{c.title}</span>{live && c.coldAccuracy === null ? <span className="sub">{c.coldAnswers ? `${5 - c.coldAnswers} more first-try answers to grade` : 'Graded after 5 first-try answers'}</span> : !live ? <span className="sub">In production</span> : null}</span>
                    <span className="num" style={{ width: 64, textAlign: 'right', fontWeight: 600, color: c.lastMock === null ? 'var(--ink-4)' : c.lastMock >= PASS ? 'var(--ok)' : 'var(--warn)' }}>{c.lastMock === null ? '—' : `${Math.round(c.lastMock)}%`}</span>
                    <span className="num" style={{ width: 84, textAlign: 'right', fontWeight: 600, color: c.coldAccuracy === null ? 'var(--ink-4)' : 'var(--ink)' }}>{c.coldAccuracy === null ? '—' : `${Math.round(c.coldAccuracy)}%`}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="t-small"><b className="t-ink">First try</b> counts only questions you hadn’t seen in 30 days, over the last 60 days, so it reflects what you’d do on the paper, not what you’ve just been shown.</p>
        </section>
      </div>
    </div>
  );
}
