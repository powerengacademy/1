'use client';
/**
 * Grades (founder direction 2026-12-07): two scores, kept simple.
 *  - GRADE: the best attempt at every question, exams included, weighted by the paper.
 *  - RETENTION: what you'd still recall a week from now, the number the engine works on,
 *    read on the learner's own calibrated forgetting curve; charted over time against a pass
 *    line at 1.5× the core ideas a 65% rests on.
 * Then exam results, and both scores by chapter.
 */
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CALIBRATION_MIN, CORE_SHARE, PASS, PASS_LINE_FACTOR, PASS_LINE_SHARE, bestGrade, chapterRetention, chapterViews, fmtDate, retention, type Calibration, type Retention } from '../model';
import { useCoach } from '../provider';
import { PageHead } from './shell';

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

function ScoreTile({ id, title, pct, mark, markLabel, children }: { id: string; title: string; pct: number; mark: number; markLabel: string; children: React.ReactNode }) {
  const over = pct >= mark;
  return (
    <section className="card card-pad score-tile" aria-labelledby={id}>
      <h2 className="t-label" id={id}>{title}</h2>
      <p className="score-big num">{pct}<small>%</small></p>
      <div className="score-bar" role="img" aria-label={`${pct}% against ${markLabel} ${mark}%`}>
        <i className={over ? 'ok' : ''} style={{ width: `${Math.min(100, pct)}%` }} />
        <b style={{ left: `${mark}%` }} />
      </div>
      <p className="score-mark t-small"><span>{markLabel} {mark}%</span><span>{over ? 'Above it' : `${mark - pct} to go`}</span></p>
      <p className="t-small">{children}</p>
    </section>
  );
}

function calibrationNote(c: Calibration): string {
  if (c.n < CALIBRATION_MIN) {
    return `Until it has ${CALIBRATION_MIN} of your spaced recalls to learn from (it has ${c.n}), the engine reads your memory on the standard forgetting curve.`;
  }
  const obs = Math.round(c.observed * 100);
  const exp = Math.round(c.expected * 100);
  const tail = c.k > 1.08 ? `so it reads your memories as lasting longer than standard, about ${c.k.toFixed(1)}×.`
    : c.k < 0.92 ? `so it reads your memories as fading faster than standard: they last about ${c.k.toFixed(1)}× as long.`
      : 'which matches the standard curve.';
  return `Fitted to your ${c.n} spaced recalls: you got ${obs}% right where the standard curve expected ${exp}%, ${tail}`;
}

export function Grades() {
  const { progress } = useCoach();
  const [now] = useState(() => Date.now());
  const views = useMemo(() => chapterViews(progress, now), [progress, now]);
  const r = useMemo(() => retention(progress, now), [progress, now]);
  const grade = useMemo(() => bestGrade(progress), [progress]);
  const exams = progress.exams.filter((e) => e.finishedAt).sort((a, b) => b.number - a.number);
  const live = views.filter((v) => v.hasContent);
  const nowPts = Math.round(r.points);
  const toGo = Math.max(0, r.line - nowPts);
  const linePct = Math.round(PASS_LINE_SHARE * 100);
  const best = exams.reduce<number | null>((m, e) => (e.score === null ? m : Math.max(m ?? 0, e.score)), null);

  return (
    <div className="page">
      <PageHead title="Grades" label="Measured, not guessed" />
      <div className="stack-lg">
        <div className="score-pair">
          <ScoreTile id="grade-h" title="Grade" pct={grade.pct} mark={PASS} markLabel="Pass mark">
            Your best attempt at every question, exams included, weighted by the marks each topic carries. {grade.right} of {grade.pool} questions answered right at least once.
          </ScoreTile>
          <ScoreTile id="ret-tile-h" title="Retention" pct={r.pct} mark={linePct} markLabel="Pass line">
            What you’d still recall a week from now if you stopped studying today. This is the number your sessions are built to raise.
          </ScoreTile>
        </div>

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
            Each topic’s points count by the chance you’d recall it a week from now. That chance rises each time you recall the topic after a longer gap (1 day, 3 days, a week, 2 weeks…) and falls as time passes without one.
            Scoring {PASS}% takes about {Math.round(CORE_SHARE * 100)}% of the exam-weighted points (you’d guess some of the rest on a four-option paper).
            The pass line asks for {PASS_LINE_FACTOR}× that, {linePct}%, so a bad day still passes.
          </p>
          <p className="t-small">{calibrationNote(r.calibration)}</p>
          <p className="t-small">Counts the {r.total} points in the chapters built so far ({live.map((v) => v.title).join(', ')}). The total rises as chapters are added.</p>
        </section>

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
              <span className="t-label" style={{ fontSize: 11.5, width: 64, textAlign: 'right' }}>Grade</span>
              <span className="t-label" style={{ fontSize: 11.5, width: 84, textAlign: 'right' }}>Retention</span>
            </div>
            <div className="rows">
              {views.map((v) => {
                const g = grade.chapters.find((c) => c.chapterId === v.id);
                const ret = v.hasContent ? chapterRetention(progress, v.id, now, r.calibration.k) : null;
                return (
                  <div key={v.id} className="row" style={{ minHeight: 50, opacity: v.hasContent ? 1 : 0.5 }}>
                    <span className="grow"><span className="title" style={{ fontSize: 15.5 }}>{v.title}</span>{!v.hasContent ? <span className="sub">In production</span> : null}</span>
                    <span className="num" style={{ width: 64, textAlign: 'right', fontWeight: 600, color: !g ? 'var(--ink-4)' : g.pct >= PASS ? 'var(--ok)' : 'var(--ink)' }}>{g ? `${g.pct}%` : '—'}</span>
                    <span className="num" style={{ width: 84, textAlign: 'right', fontWeight: 600, color: ret === null ? 'var(--ink-4)' : ret >= linePct ? 'var(--ok)' : 'var(--ink)' }}>{ret === null ? '—' : `${ret}%`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
