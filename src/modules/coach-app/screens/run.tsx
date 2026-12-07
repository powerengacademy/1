'use client';
/**
 * Every question: a quick-fire run through the whole bank (or one chapter), in a fresh
 * random order. Tap an answer and it's marked at once. A miss shows why, offers the lesson,
 * and comes back in the next round, until every question has been answered right once.
 *
 * Answers count toward memory like any review. The run itself (deck, round, position) is
 * kept on this device, so leaving and coming back resumes where you were.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, CheckCircle2, Layers, RotateCcw, Shuffle, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { beatText, chapterTitle, chaptersWithContent, course, questionText } from '../content';
import { dayKey, minutesLabel, questionById, recordAnswer, type SessionLog } from '../model';
import { useActiveTime } from '../active-time';
import { useCoach } from '../provider';
import { Prose, QuestionFigures } from '../prose';
import { Sheet, Switch, ease, spring } from '../ui';

interface RunState {
  v: 1;
  chapterId: string | null;
  includeSealed: boolean;
  total: number;
  round: number;
  deck: string[];
  pos: number;
  mastered: string[];
  /** Missed in the current round: the next round's deck. */
  again: string[];
  /** Missed at least once in this run. */
  everMissed: string[];
  firstTry: { right: number; answered: number };
  seconds: number;
  startedAt: number;
}

const AUTO_NEXT_MS = 1100;

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function Stem({ text }: { text: string }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const isItem = (l: string) => /^\d+[).]\s/.test(l);
  const items = lines.filter(isItem);
  return (
    <div>
      <h1 className="stem">{lines.filter((l) => !isItem(l)).join(' ')}</h1>
      {items.length ? (
        <ol className="statements">
          {items.map((l) => {
            const m = l.match(/^(\d+)[).]\s+(.*)$/);
            return <li key={l}><span className="n">{m?.[1]}</span><span>{m?.[2]}</span></li>;
          })}
        </ol>
      ) : null}
    </div>
  );
}

export function Run({ chapterId, from }: { chapterId: string | null; from: 'exams' | 'review' | 'chapter' }) {
  const { progress, update, buzz, flush, userId } = useCoach();
  const router = useRouter();
  const reduce = useReducedMotion();
  const KEY = `pea.coach.run.${userId}`;
  const back = from === 'chapter' && chapterId ? `/coach/chapters/${chapterId}` : from === 'review' ? '/coach/review' : '/coach/exams';

  const [run, setRun] = useState<RunState | null>(null);
  const [saved, setSaved] = useState<RunState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [includeSealed, setIncludeSealed] = useState(false);
  const [verdict, setVerdict] = useState<{ picked: string; correct: boolean } | null>(null);
  const [lesson, setLesson] = useState<string | null>(null);
  const active = useActiveTime();
  // One sitting = what gets logged as a session: answers since the last log, and the active
  // time (not the wall clock) they took.
  const sitting = useRef({ answered: 0, right: 0, startedAt: Date.now(), activeFrom: 0 });

  const sealed = useMemo(() => new Set(progress.state.sealed), [progress.state.sealed]);
  const inScope = useMemo(() => course.questions.filter((q) => {
    const ch = course.beats.find((b) => b.id === q.beatId)?.chapterId;
    return chapterId ? ch === chapterId : !!ch && chaptersWithContent.has(ch);
  }).filter((q) => !!questionText(q.id)), [chapterId]);
  const sealedCount = inScope.filter((q) => sealed.has(q.id)).length;
  const scopeName = chapterId ? chapterTitle(chapterId) : 'Whole paper';

  // Load a run in progress for this scope.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const r = raw ? (JSON.parse(raw) as RunState) : null;
      if (r && r.v === 1 && r.chapterId === chapterId && r.deck.every((id) => questionText(id))) setSaved(r);
    } catch { /* a broken saved run is just ignored */ }
    setLoaded(true);
  }, [KEY, chapterId]);

  const persist = useCallback((r: RunState | null) => {
    try {
      if (r) localStorage.setItem(KEY, JSON.stringify(r));
      else localStorage.removeItem(KEY);
    } catch { /* storage full or blocked: the run still works, it just won't resume */ }
  }, [KEY]);

  // ---- timing for the current question (app-in-background time doesn't count)
  const shownAt = useRef(performance.now());
  const hiddenMs = useRef(0);
  const hiddenSince = useRef<number | null>(null);
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') hiddenSince.current = performance.now();
      else if (hiddenSince.current !== null) { hiddenMs.current += performance.now() - hiddenSince.current; hiddenSince.current = null; }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);

  const qid = run && run.pos < run.deck.length ? run.deck[run.pos]! : null;
  const qt = qid ? questionText(qid) : undefined;
  const q = qid ? questionById(qid) : undefined;
  const phase: 'intro' | 'q' | 'round' | 'done' = !run ? 'intro' : qid ? 'q' : run.again.length ? 'round' : 'done';

  useEffect(() => {
    shownAt.current = performance.now();
    hiddenMs.current = 0;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [qid, run?.round]);

  const logSitting = useCallback(() => {
    const s = sitting.current;
    if (!s.answered) return;
    const at = Date.now();
    const ms = active();
    const log: SessionLog = { at: s.startedAt, seconds: Math.max(1, Math.round((ms - s.activeFrom) / 1000)), answered: s.answered, right: s.right, learned: 0, kind: 'review' };
    sitting.current = { answered: 0, right: 0, startedAt: at, activeFrom: ms };
    update((p) => ({
      ...p,
      sessions: [...p.sessions, log],
      state: p.state.sessionDays.includes(dayKey(at)) ? p.state : { ...p.state, sessionDays: [...p.state.sessionDays, dayKey(at)] },
    }));
  }, [update, active]);

  const start = (fresh: boolean) => {
    if (!fresh && saved) {
      setRun(saved);
    } else {
      const deck = shuffle(inScope.filter((x) => includeSealed || !sealed.has(x.id)).map((x) => x.id));
      const r: RunState = {
        v: 1, chapterId, includeSealed, total: deck.length, round: 1, deck, pos: 0, mastered: [], again: [], everMissed: [],
        firstTry: { right: 0, answered: 0 }, seconds: 0, startedAt: Date.now(),
      };
      setRun(r);
      persist(r);
    }
    sitting.current = { answered: 0, right: 0, startedAt: Date.now(), activeFrom: active() };
  };

  const answer = (label: string) => {
    if (!run || !qid || !q || !qt || verdict) return;
    const now = Date.now();
    const ms = Math.max(300, performance.now() - shownAt.current - hiddenMs.current - (hiddenSince.current !== null ? performance.now() - hiddenSince.current : 0));
    const correct = label === qt.correct;
    update((p) => recordAnswer(p, { questionId: qid, correct, ms, at: now, context: 'review' }));
    buzz(correct ? 'right' : 'wrong');
    sitting.current.answered++;
    if (correct) sitting.current.right++;
    setVerdict({ picked: label, correct });
    const r: RunState = {
      ...run,
      seconds: run.seconds + Math.round(ms / 1000),
      mastered: correct ? [...run.mastered, qid] : run.mastered,
      again: correct ? run.again : [...run.again, qid],
      everMissed: !correct && !run.everMissed.includes(qid) ? [...run.everMissed, qid] : run.everMissed,
      firstTry: run.round === 1 ? { right: run.firstTry.right + (correct ? 1 : 0), answered: run.firstTry.answered + 1 } : run.firstTry,
    };
    setRun(r);
    persist(r);
  };

  // Built from the run as rendered, so the auto-advance and a tap on Next landing together
  // both produce the same next position (never a skipped question).
  const advance = useCallback(() => {
    if (!run) return;
    const n = { ...run, pos: run.pos + 1 };
    if (n.pos >= n.deck.length && !n.again.length) { persist(null); logSitting(); }
    else persist(n);
    setVerdict(null); // in the same render as the new question: no frame shows its marks
    setRun(n);
  }, [run, persist, logSitting]);

  const nextRound = () => {
    if (!run) return;
    const r: RunState = { ...run, round: run.round + 1, deck: shuffle(run.again), pos: 0, again: [] };
    setVerdict(null);
    setRun(r);
    persist(r);
  };

  // A right answer moves on by itself; a miss waits for you.
  useEffect(() => {
    if (!verdict?.correct || lesson) return;
    const t = setTimeout(advance, AUTO_NEXT_MS);
    return () => clearTimeout(t);
  }, [verdict, lesson, advance]);

  // Keyboard: A-D / 1-4 answer, Enter continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lesson || e.metaKey || e.ctrlKey || e.altKey || phase !== 'q' || !qt) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') { if (e.key === 'Enter') return; }
      if (e.key === 'Enter') { if (verdict) { e.preventDefault(); advance(); } return; }
      if (verdict) return;
      const k = e.key.toLowerCase();
      const label = /^[1-4]$/.test(k) ? 'abcd'[Number(k) - 1] : k;
      if (label && qt.options.some((o) => o.label === label)) answer(label);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const leave = async () => {
    logSitting();
    await flush();
    router.push(back);
  };

  const lessonBeat = lesson ? beatText(lesson) : undefined;
  const lessonSheet = lessonBeat ? (
    <Sheet open={!!lesson} onOpenChange={(o) => { if (!o) setLesson(null); }} label={`Lesson · ${chapterTitle(course.beats.find((b) => b.id === lesson)?.chapterId ?? '')}`} title={lessonBeat.title}>
      <Prose beat={lessonBeat} />
    </Sheet>
  ) : null;

  const mastered = run?.mastered.length ?? 0;
  const total = run?.total ?? 0;
  const bar = (
    <div className="focus-bar">
      <button className="bar-exit" onClick={() => void leave()}><X size={20} aria-hidden />Exit</button>
      <div className="meter" role="progressbar" aria-label="Answered right" aria-valuemin={0} aria-valuemax={total} aria-valuenow={mastered}>
        <motion.i initial={false} animate={{ width: `${total ? (100 * mastered) / total : 0}%` }} transition={spring} style={{ background: 'var(--ok-fill)' }} />
      </div>
      <span className="meter-count">{run ? `${mastered} / ${total}` : ''}</span>
    </div>
  );

  if (!loaded) return <div className="focus">{bar}</div>;

  /* ---------------------------------------------------------------- intro */
  if (phase === 'intro') {
    const n = inScope.length - (includeSealed ? 0 : sealedCount);
    return (
      <div className="focus">
        {bar}
        <main className="focus-body" style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
          <p className="t-label">Every question · {scopeName}</p>
          <h1 className="t-hero">Run the whole bank</h1>
          <div className="card" style={{ padding: 6 }}>
            {[
              { Icon: Shuffle, t: 'Shuffled, one after another', d: 'Tap an answer and it’s marked at once. Right ones move on by themselves.' },
              { Icon: BookOpen, t: 'Miss one, open the lesson', d: 'See why your answer fails, then read the topic it came from.' },
              { Icon: RotateCcw, t: 'Misses come back', d: 'Each round repeats what you missed, until every question has been answered right.' },
            ].map(({ Icon, t, d }) => (
              <div key={t} className="row" style={{ alignItems: 'flex-start' }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--act-wash)', color: 'var(--act)', flex: 'none' }}><Icon size={20} /></span>
                <span className="grow"><span className="title">{t}</span><span className="sub" style={{ fontSize: 15.5 }}>{d}</span></span>
              </div>
            ))}
          </div>
          {sealedCount ? (
            <div className="card card-pad kv" style={{ alignItems: 'center', gap: 16 }}>
              <span style={{ display: 'grid', gap: 3 }}>
                <span style={{ fontWeight: 600 }}>Include the {sealedCount} held back for exams</span>
                <span className="t-small">They’re kept unseen so your exams stay a fair test. Run them now and later exams reuse questions you’ve seen.</span>
              </span>
              <Switch label={`Include the ${sealedCount} questions held back for exams`} checked={includeSealed} onChange={setIncludeSealed} />
            </div>
          ) : null}
          {saved ? (
            <section className="card card-pad" style={{ display: 'grid', gap: 12, boxShadow: 'inset 0 0 0 2px var(--act), var(--shadow-2)' }}>
              <p className="t-label" style={{ color: 'var(--act)' }}>In progress on this device</p>
              <p className="t-body" style={{ margin: 0 }}>Round {saved.round} · {saved.mastered.length} of {saved.total} answered right</p>
              <button className="btn btn-primary btn-block" onClick={() => start(false)}>Resume <ArrowRight size={19} /></button>
            </section>
          ) : null}
        </main>
        <div className="focus-dock">
          <button className={`btn btn-block ${saved ? 'btn-quiet' : 'btn-primary'}`} onClick={() => start(true)} disabled={!n}>
            <Layers size={18} /> {saved ? `Start over with ${n}` : `Start · ${n} question${n === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- between rounds */
  if (phase === 'round' && run) {
    const missedNow = run.again.length;
    return (
      <div className="focus">
        {bar}
        <main className="focus-body" style={{ display: 'grid', gap: 16, paddingTop: 28, alignContent: 'start' }}>
          <p className="t-label">Round {run.round} done</p>
          <h1 className="t-hero">{missedNow} to go again</h1>
          <p className="t-body">{run.mastered.length} of {run.total} answered right so far. The {missedNow === 1 ? 'one' : missedNow} you missed come{missedNow === 1 ? 's' : ''} back now, in a new order.</p>
          <div className="card rows" style={{ overflow: 'hidden' }}>
            {run.again.map((id) => {
              const t = questionText(id);
              const beat = questionById(id)?.beatId ?? '';
              return (
                <button key={id} type="button" className="row" onClick={() => setLesson(beat)}>
                  <XCircle size={20} color="var(--bad)" style={{ flex: 'none' }} aria-hidden />
                  <span className="grow"><span className="title" style={{ fontSize: 15.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t?.stem.split('\n')[0]}</span><span className="sub">{beatText(beat)?.title}</span></span>
                  <BookOpen size={19} color="var(--act)" aria-label="Open the lesson" />
                </button>
              );
            })}
          </div>
        </main>
        <div className="focus-dock"><button className="btn btn-primary btn-block" onClick={nextRound}>Round {run.round + 1} · {missedNow} question{missedNow === 1 ? '' : 's'} <ArrowRight size={19} /></button></div>
        {lessonSheet}
      </div>
    );
  }

  /* ---------------------------------------------------------------- done */
  if (phase === 'done' && run) {
    const pct = run.firstTry.answered ? Math.round((100 * run.firstTry.right) / run.firstTry.answered) : 0;
    return (
      <div className="focus">
        <main className="focus-body" style={{ display: 'grid', gap: 18, paddingTop: 36, alignContent: 'start' }}>
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }} style={{ width: 64, height: 64, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'var(--ok-wash)', color: 'var(--ok)' }}>
            <Check size={34} strokeWidth={2.6} />
          </motion.div>
          <h1 className="t-hero">All {run.total} answered right</h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            {[[`${pct}%`, 'right first time'], [String(run.round), run.round === 1 ? 'round' : 'rounds'], [minutesLabel(run.seconds), 'answering']].map(([v, l]) => (
              <div key={l} className="card" style={{ padding: 14, display: 'grid', gap: 6 }}>
                <span className="num" style={{ font: '600 24px/1 var(--data)' }}>{v}</span>
                <span className="t-small">{l}</span>
              </div>
            ))}
          </div>
          {run.everMissed.length ? (
            <section style={{ display: 'grid', gap: 10 }}>
              <h2 className="t-label">Missed at least once</h2>
              <div className="card rows" style={{ overflow: 'hidden' }}>
                {run.everMissed.map((id) => {
                  const beat = questionById(id)?.beatId ?? '';
                  return (
                    <button key={id} type="button" className="row" onClick={() => setLesson(beat)}>
                      <span className="grow"><span className="title" style={{ fontSize: 15.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{questionText(id)?.stem.split('\n')[0]}</span><span className="sub">{beatText(beat)?.title}</span></span>
                      <BookOpen size={19} color="var(--act)" aria-label="Open the lesson" />
                    </button>
                  );
                })}
              </div>
              <p className="t-small">These come back in your daily sessions too, spaced so they stick.</p>
            </section>
          ) : <p className="t-body">Every one right on the first pass.</p>}
        </main>
        <div className="focus-dock" style={{ flexDirection: 'column' }}>
          <button className="btn btn-primary btn-block" onClick={() => { setRun(null); setSaved(null); }}>Run it again</button>
          <Link href={back} className="btn btn-text" style={{ alignSelf: 'center' }}>Done</Link>
        </div>
        {lessonSheet}
      </div>
    );
  }

  /* ---------------------------------------------------------------- a question */
  if (!run || !qid || !qt || !q) return null;
  const beatId = q.beatId;
  const chId = course.beats.find((b) => b.id === beatId)?.chapterId ?? '';
  return (
    <div className="focus">
      {bar}
      <motion.main key={`${run.round}:${qid}`} className="focus-body" initial={reduce ? { opacity: 0 } : { opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={ease}>
        <p className="t-label" style={{ marginBottom: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ color: run.round > 1 ? 'var(--warn)' : undefined }}>{run.round > 1 ? `Round ${run.round}` : 'Every question'}</span>
          <span aria-hidden>·</span><span>{run.pos + 1} of {run.deck.length}</span>
          <span aria-hidden>·</span><span>{chapterTitle(chId)}</span>
        </p>
        <Stem text={qt.stem} />
        <QuestionFigures questionId={qid} />
        <div className="opts" role="radiogroup" aria-label="Answers">
          {qt.options.map((o) => {
            const state = verdict ? (o.label === qt.correct ? 'right' : o.label === verdict.picked ? 'wrong' : 'dim') : '';
            return (
              <motion.button
                key={o.label} type="button" role="radio" aria-checked={verdict?.picked === o.label}
                className={`opt ${state}`} disabled={!!verdict} onClick={() => answer(o.label)}
                whileTap={verdict || reduce ? undefined : { scale: 0.985 }}
              >
                <span className="key" aria-hidden>{o.label}</span>
                <span>{o.text}</span>
                <span className="mark" aria-hidden>{state === 'right' ? <Check size={20} strokeWidth={2.6} /> : state === 'wrong' ? <X size={20} strokeWidth={2.6} /> : null}</span>
                <span className="sr">{state === 'right' ? ' (correct answer)' : state === 'wrong' ? ' (your answer, incorrect)' : ''}</span>
              </motion.button>
            );
          })}
        </div>
        {verdict ? (
          <motion.div className="verdict" role="status" aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <h2 className="t-head" style={{ fontSize: 22 }}>
              {verdict.correct ? <CheckCircle2 className="ok-mark" size={24} aria-hidden /> : <XCircle className="bad-mark" size={24} aria-hidden />}
              {verdict.correct ? 'Correct' : `Not quite. It’s ${qt.correct.toUpperCase()}.`}
            </h2>
            {verdict.correct ? null : (
              <>
                {qt.why[verdict.picked] ? <p><b>Why {verdict.picked.toUpperCase()} doesn’t work:</b> {qt.why[verdict.picked]}</p> : null}
                <p><b>Why {qt.correct.toUpperCase()}:</b> {qt.explanation}</p>
                <div className="chips"><span className="chip chip-warn">Comes back next round</span></div>
              </>
            )}
          </motion.div>
        ) : null}
        <p className="t-small" style={{ marginTop: 16, fontSize: 13 }}>Draft question, awaiting review by a certified power engineer.</p>
      </motion.main>
      <div className="focus-dock">
        {verdict && !verdict.correct ? (
          <>
            <button className="btn btn-quiet" style={{ flex: 1 }} onClick={() => setLesson(beatId)}><BookOpen size={18} /> Learn the lesson</button>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={advance} autoFocus>Continue <ArrowRight size={19} /></button>
          </>
        ) : verdict ? (
          <button className="btn btn-primary btn-block" onClick={advance}>Next <ArrowRight size={19} /></button>
        ) : (
          <p className="t-small" style={{ margin: '0 auto', minHeight: 52, display: 'grid', placeItems: 'center' }}>Tap an answer</p>
        )}
      </div>
      {lessonSheet}
    </div>
  );
}
