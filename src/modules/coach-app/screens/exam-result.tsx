'use client';
/** An exam result: the score against the pass line, where it was lost, and every answer. */
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PASS, baking, examName, fmtDate, minutesLabel, newToYou } from '../model';
import { useCoach } from '../provider';
import { QuestionFigures } from '../prose';
import { TextGate } from '../text-gate';
import { ease } from '../ui';
import { useTo, usePaper } from '../paper-provider';

export function ExamResult({ id }: { id: string }) {
  const { progress } = useCoach();
  const ids = progress.exams.find((e) => e.id === id && e.finishedAt)?.questionIds;
  const need = useMemo(() => ({ questions: ids ?? [] }), [ids]);
  return <TextGate need={need}>{() => <ExamResultBody id={id} />}</TextGate>;
}

function ExamResultBody({ id }: { id: string }) {
  const { beatText, chapterTitle, correctOf, course, questionText } = usePaper();
  const to = useTo();
  const { progress } = useCoach();
  const exam = progress.exams.find((e) => e.id === id && e.finishedAt);
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!exam) return [];
    const byBeat = new Map<string, { right: number; total: number }>();
    for (const qid of exam.questionIds) {
      const q = course.questions.find((x) => x.id === qid);
      if (!q) continue;
      const r = byBeat.get(q.beatId) ?? { right: 0, total: 0 };
      r.total++;
      if (exam.answers[qid]?.label === correctOf(qid)) r.right++;
      byBeat.set(q.beatId, r);
    }
    return [...byBeat.entries()]
      .map(([beatId, r]) => ({ beatId, title: beatText(beatId)?.title ?? beatId, ...r }))
      .sort((a, b) => a.right / a.total - b.right / b.total);
  }, [exam]);

  if (!exam) {
    return (
      <div className="page">
        <h1 className="t-hero">Result not found</h1>
        <Link href={to('/exams')} className="btn btn-primary" style={{ marginTop: 16 }}>Back to Exams</Link>
      </div>
    );
  }

  const score = exam.score ?? 0;
  const pass = score >= PASS;
  const right = exam.questionIds.filter((q) => exam.answers[q]?.label === correctOf(q)).length;
  const missed = exam.questionIds.length - right;
  // This exam's wrong answers that are still being baked in, in Review.
  const inReview = new Set(baking(progress).map((b) => b.questionId));
  const toReview = exam.questionIds.filter((q) => inReview.has(q)).length;
  const took = Math.min(exam.finishedAt!, exam.endsAt) - exam.startedAt;
  const fresh = newToYou(progress, exam);
  // The previous exam of the same kind (and for a chapter exam, the same chapter).
  const prev = progress.exams
    .filter((e) => e.finishedAt && e.number < exam.number && (e.kind === 'chapter') === (exam.kind === 'chapter') && (exam.kind !== 'chapter' || e.chapterIds[0] === exam.chapterIds[0]))
    .sort((a, b) => b.number - a.number)[0];

  return (
    <div className="page">
      <Link href={exam.kind === 'chapter' ? to(`/chapters/${exam.chapterIds[0]}`) : to('/exams')} className="btn-text" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', marginLeft: -6 }}><ArrowLeft size={18} /> {exam.kind === 'chapter' ? chapterTitle(exam.chapterIds[0] ?? '') : 'Exams'}</Link>
      <header style={{ display: 'grid', gap: 6, margin: '10px 0 18px' }}>
        <p className="t-label">{examName(progress, exam)} · {fmtDate(exam.finishedAt!)}</p>
        <h1 className="t-hero">{pass ? 'Passed' : 'Not yet'}</h1>
      </header>

      <section className="card card-pad" style={{ display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          <span style={{ font: '700 76px/.85 var(--display)', letterSpacing: '-.03em' }} className="num">{score}</span>
          <span className="t-small" style={{ paddingBottom: 4, fontSize: 16 }}>% · {right} of {exam.questionIds.length}</span>
          <span className={`chip ${pass ? 'chip-ok' : 'chip-bad'}`} style={{ marginLeft: 'auto' }}>{pass ? 'Pass' : `Below ${PASS}`}</span>
        </div>
        <div className="scoreline" style={{ marginBottom: 22 }}>
          <motion.i initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ ...ease, duration: 0.9 }} style={{ background: pass ? 'var(--ok-fill)' : 'var(--ink-2)' }} />
          <span className="pass" style={{ left: `${PASS}%` }}><span>pass {PASS}</span></span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <span className="chip chip-plain">{minutesLabel(took / 1000)} used</span>
          {prev ? <span className="chip chip-plain">Last time: {prev.score}%</span> : <span className="chip chip-plain">Your baseline</span>}
          <span className="chip chip-plain">{fresh === exam.questionIds.length ? 'All new to you' : `${fresh} of ${exam.questionIds.length} new to you`}</span>
        </div>
        {missed ? (
          <p className="t-small">{toReview ? `The ${toReview === 1 ? 'one' : toReview} you got wrong ${toReview === 1 ? 'is' : 'are'} in Review, from the day after the exam, until baked in.` : `All ${missed} you got wrong here are baked in.`}</p>
        ) : null}
      </section>

      <h2 className="t-label" style={{ margin: '26px 0 10px' }}>Weakest first</h2>
      <div className="card rows" style={{ overflow: 'hidden' }}>
        {rows.map((r) => (
          <div key={r.beatId} className="row" style={{ minHeight: 52 }}>
            <span className="grow"><span className="title" style={{ fontSize: 15.5 }}>{r.title}</span></span>
            <span className="num" style={{ fontWeight: 600, color: r.right < r.total ? 'var(--warn)' : 'var(--ok)' }}>{r.right}/{r.total}</span>
          </div>
        ))}
      </div>

      <h2 className="t-label" style={{ margin: '26px 0 10px' }}>Every answer</h2>
      <div className="card rows" style={{ overflow: 'hidden' }}>
        {exam.questionIds.map((qid, n) => {
          const qt = questionText(qid);
          if (!qt) return null;
          const mine = exam.answers[qid]?.label ?? null;
          const ok = mine === qt.correct;
          const isOpen = open === qid;
          return (
            <div key={qid}>
              <button type="button" className="row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : qid)}>
                <span style={{ width: 28, height: 28, borderRadius: 8, display: 'grid', placeItems: 'center', flex: 'none', background: ok ? 'var(--ok-wash)' : 'var(--bad-wash)', color: ok ? 'var(--ok)' : 'var(--bad)' }}>{ok ? <Check size={17} strokeWidth={2.6} /> : <X size={17} strokeWidth={2.6} />}</span>
                <span className="grow">
                  <span className="title" style={{ fontSize: 15.5, display: '-webkit-box', WebkitLineClamp: isOpen ? 'unset' : 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n + 1}. {qt.stem.split('\n')[0]}</span>
                  <span className="sub">{mine ? `You: ${mine.toUpperCase()}` : 'Not answered'}{ok ? '' : ` · Answer: ${qt.correct.toUpperCase()}`}</span>
                </span>
                <ChevronDown className="chev" size={20} style={{ transform: isOpen ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} aria-hidden />
              </button>
              {isOpen ? (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={ease} style={{ padding: '0 16px 16px 58px', display: 'grid', gap: 10 }}>
                  <QuestionFigures questionId={qid} />
                  <div style={{ display: 'grid', gap: 6 }}>
                    {qt.options.map((o) => (
                      <p key={o.label} style={{ margin: 0, fontSize: 15.5, color: o.label === qt.correct ? 'var(--ok)' : o.label === mine ? 'var(--bad)' : 'var(--ink-2)', fontWeight: o.label === qt.correct || o.label === mine ? 700 : 400 }}>
                        {o.label.toUpperCase()}. {o.text}
                      </p>
                    ))}
                  </div>
                  {!ok && mine && qt.why[mine] ? <p className="t-small" style={{ fontSize: 15 }}><b className="t-ink">Why {mine.toUpperCase()} doesn’t work:</b> {qt.why[mine]}</p> : null}
                  <p className="t-small" style={{ fontSize: 15 }}><b className="t-ink">Why {qt.correct.toUpperCase()}:</b> {qt.explanation}</p>
                </motion.div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
