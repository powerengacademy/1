'use client';

import * as React from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import type { PublicQuestion } from '@/contracts';
import { TechnicalBlock, TechnicalText } from '@/components/technical-text';
import { ReportProblem } from '@/components/feedback/report-problem';
import { checkPracticeAnswer } from '@/modules/practice/persistence';
import { cn } from '@/lib/utils';

/**
 * The bank's practice screen (docs/DESIGN_LOGSHEET.md). One question, big targets,
 * one action. Pick (tap or 1-4), Check (Enter), read why, Next. Every answer is
 * graded and saved server-side the moment it's checked (the client never holds
 * the key). `deferFeedback` (the first reading) saves silently and marks the whole
 * set at the end, like a paper.
 */

export interface SessionItem {
  question: PublicQuestion;
  /** Display order: original option indices. */
  order: number[];
  sectionId: string;
  sectionTitle: string;
  review: boolean;
}

interface Result {
  questionId: string;
  selected: number; // original index
  correct: boolean;
  answerIndex: number | null;
  explanation: string | null;
  coldRead: boolean;
}

type Phase = 'answering' | 'checking' | 'revealed' | 'error';

const L = (i: number) => String.fromCharCode(65 + i);

export function SessionRunner({
  title,
  items,
  deferFeedback = false,
  againHref,
  doneHref = '/bank',
  isSample = false,
  emptyMessage = 'There are no questions for this set yet.',
}: {
  emptyMessage?: string;
  title: string;
  items: SessionItem[];
  deferFeedback?: boolean;
  againHref: string;
  doneHref?: string;
  isSample?: boolean;
}) {
  const [idx, setIdx] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null); // DISPLAY index
  const [phase, setPhase] = React.useState<Phase>('answering');
  const [error, setError] = React.useState<string | null>(null);
  const [results, setResults] = React.useState<(Result | null)[]>(() => items.map(() => null));
  const [finished, setFinished] = React.useState(false);
  const pending = React.useRef<Promise<void>[]>([]);
  const startedAt = React.useRef(Date.now());
  const stemRef = React.useRef<HTMLHeadingElement>(null);
  const feedbackRef = React.useRef<HTMLElement>(null);

  const item = items[idx];
  const result = results[idx] ?? null;
  const answered = results.filter(Boolean).length;
  const right = results.filter((r) => r?.correct).length;

  React.useEffect(() => {
    startedAt.current = Date.now();
    stemRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [idx]);

  const grade = React.useCallback(
    async (at: number, display: number) => {
      const it = items[at]!;
      const original = it.order[display]!;
      const r = await checkPracticeAnswer({
        questionId: it.question.id,
        topicId: it.question.topicId,
        selectedIndex: original,
        isCorrect: false, // ignored: graded server-side from the stored key
        difficultyValue: it.question.difficultyValue,
        timeMs: Date.now() - startedAt.current,
        isSample,
      });
      if (!r.ok) {
        throw new Error(r.sessionExpired ? 'expired' : 'save');
      }
      const res: Result = {
        questionId: it.question.id,
        selected: original,
        correct: r.correct,
        answerIndex: r.answerIndex,
        explanation: r.explanation,
        coldRead: r.coldRead ?? true,
      };
      setResults((prev) => {
        const next = [...prev];
        next[at] = res;
        return next;
      });
    },
    [items, isSample],
  );

  const failMessage = (e: unknown) =>
    e instanceof Error && e.message === 'expired'
      ? 'Your session expired. Log in again to keep saving answers.'
      : "That answer didn't save. Check your connection and try again.";

  const advance = React.useCallback(() => {
    setPicked(null);
    setPhase('answering');
    setError(null);
    if (idx + 1 >= items.length) setFinished(true);
    else setIdx(idx + 1);
  }, [idx, items.length]);

  const submit = React.useCallback(async () => {
    if (picked === null || phase === 'checking') return;
    if (deferFeedback) {
      // Save in the background; the paper is marked at the end.
      const p = grade(idx, picked).catch((e) => {
        setError(failMessage(e));
      });
      pending.current.push(p);
      advance();
      return;
    }
    setPhase('checking');
    try {
      await grade(idx, picked);
      setPhase('revealed');
    } catch (e) {
      setError(failMessage(e));
      setPhase('error');
    }
  }, [picked, phase, deferFeedback, grade, idx, advance]);

  // On a phone the verdict lands below the fold: bring it up (instant under reduced motion).
  React.useEffect(() => {
    if (phase !== 'revealed') return;
    const el = feedbackRef.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight * 0.75) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, [phase]);

  const primary = React.useCallback(() => {
    if (phase === 'revealed') advance();
    else void submit();
  }, [phase, advance, submit]);

  React.useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = item?.order.length ?? 0;
      const k = e.key.toLowerCase();
      const num = Number(k);
      const letter = k.length === 1 ? k.charCodeAt(0) - 97 : -1;
      const choice = num >= 1 && num <= n ? num - 1 : letter >= 0 && letter < n ? letter : null;
      if (choice !== null && (phase === 'answering' || phase === 'error')) {
        e.preventDefault();
        setPicked(choice);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        primary();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [finished, item, phase, primary]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-16 text-center">
        <p className="plate text-ls-graphite">{title}</p>
        <h1 className="w-semi mt-3 text-[28px] font-bold">Nothing to do here right now.</h1>
        <p className="mt-2 text-[16px] text-ls-graphite">{emptyMessage}</p>
        <a href={doneHref} className="mt-6 inline-flex h-12 items-center gap-2 bg-ls-ink px-5 font-semibold text-ls-paper">
          Back to Today <ArrowRight aria-hidden className="h-4 w-4" />
        </a>
      </div>
    );
  }

  if (finished) {
    return (
      <SetResults
        title={title}
        items={items}
        results={results}
        pending={pending.current}
        deferFeedback={deferFeedback}
        againHref={againHref}
        doneHref={doneHref}
        saveError={error}
      />
    );
  }

  const q = item!.question;
  const revealed = phase === 'revealed' && result !== null;
  const answerDisplay = revealed && result.answerIndex !== null ? item!.order.indexOf(result.answerIndex) : -1;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-[820px] flex-col px-4 pb-28 pt-4 sm:px-6 lg:pb-32">
      {/* Progress: one tick per question, filled as it's answered */}
      <div className="sticky top-14 z-20 -mx-4 bg-ls-paper/100 px-4 pb-3 pt-2 sm:-mx-6 sm:px-6">
        <div className="flex items-baseline justify-between gap-4">
          <p className="plate truncate text-ls-graphite">{title}</p>
          <p className="readout shrink-0 text-[13px] text-ls-graphite">
            <span className="text-ls-ink">{idx + 1}</span>/{items.length}
            {!deferFeedback && answered > 0 && <span> · {right} right</span>}
          </p>
        </div>
        <div className="mt-2 flex gap-[3px]" aria-hidden="true">
          {items.map((_, i) => {
            const r = results[i];
            return (
              <span
                key={i}
                className={cn(
                  'h-1.5 flex-1',
                  i === idx && 'bg-ls-ink',
                  i !== idx && !r && 'bg-ls-rule',
                  i !== idx && r && (deferFeedback ? 'bg-ls-graphite' : r.correct ? 'bg-ls-go' : 'bg-ls-pen'),
                )}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="plate text-ls-graphite">{item!.sectionTitle}</span>
        {item!.review && <span className="plate bg-ls-mark px-1.5 py-1 text-ls-ink">Review</span>}
      </div>
      <h1
        ref={stemRef}
        tabIndex={-1}
        className="w-semi mt-3 text-[22px] font-semibold leading-[1.22] outline-none sm:text-[27px]"
      >
        <TechnicalText text={q.stem} />
      </h1>

      <div role="radiogroup" aria-label="Answer options" className="mt-6 flex flex-col gap-2.5">
        {item!.order.map((orig, d) => {
          const isPicked = picked === d;
          const isAnswer = revealed && d === answerDisplay;
          const struck = revealed && isPicked && !isAnswer;
          return (
            <button
              key={orig}
              type="button"
              role="radio"
              aria-checked={isPicked}
              disabled={phase === 'checking' || revealed}
              onClick={() => setPicked(d)}
              className={cn(
                'group flex min-h-[60px] w-full items-start gap-4 border px-4 py-3.5 text-left text-[17px] leading-snug transition-colors',
                !revealed && !isPicked && 'border-ls-rule bg-ls-paper hover:border-ls-ink',
                !revealed && isPicked && 'border-ls-ink bg-ls-sheet shadow-[inset_0_0_0_1px_rgb(var(--ls-ink))]',
                isAnswer && 'border-ls-ink bg-ls-mark',
                struck && 'border-ls-pen bg-ls-paper',
                revealed && !isAnswer && !struck && 'border-ls-rule opacity-60',
              )}
            >
              <span
                className={cn(
                  'readout flex h-7 w-7 shrink-0 items-center justify-center border text-[13px]',
                  isPicked || isAnswer ? 'border-ls-ink bg-ls-ink text-ls-paper' : 'border-ls-ink/60',
                  struck && 'border-ls-pen bg-ls-pen',
                )}
              >
                {L(d)}
              </span>
              <span className={cn('pt-0.5', struck && 'text-ls-pen line-through decoration-2')}>
                <TechnicalText text={q.options[orig] ?? ''} />
              </span>
              {isAnswer && <Check aria-label="Correct answer" className="ml-auto mt-1 h-5 w-5 shrink-0" />}
              {struck && <X aria-label="Your answer" className="ml-auto mt-1 h-5 w-5 shrink-0 text-ls-pen" />}
            </button>
          );
        })}
      </div>

      {revealed && result && (
        <section ref={feedbackRef} aria-live="polite" className="mt-6 scroll-mt-28 border-t-2 border-ls-ink pt-5">
          <p className="w-semi text-[22px] font-bold">
            {result.correct ? 'Right.' : `Not quite. The answer is ${L(answerDisplay)}.`}
          </p>
          <p className="readout mt-1 text-[12px] text-ls-graphite">
            {result.coldRead
              ? 'Counted in full: new to you, or long enough ago that memory can’t help.'
              : result.correct
                ? 'Seen recently, so this right answer counts for a quarter.'
                : 'A miss always counts in full.'}
          </p>
          {result.explanation && (
            <div className="mt-4 text-[16px] leading-relaxed text-ls-ink">
              <TechnicalBlock text={result.explanation} />
            </div>
          )}
          <div className="mt-3">
            <ReportProblem kind="question" itemId={q.id} />
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 border border-ls-pen px-4 py-3 text-[15px] text-ls-pen">
          {error}
        </p>
      )}

      {/* The one action, in the thumb zone */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ls-ink bg-ls-paper">
        <div className="mx-auto flex max-w-[820px] items-center gap-4 px-4 py-3 sm:px-6">
          <p className="readout hidden flex-1 text-[12px] text-ls-graphite sm:block">
            {revealed ? 'Enter for next' : '1-4 to pick · Enter to check'}
          </p>
          <button
            type="button"
            onClick={primary}
            disabled={(picked === null && !revealed) || phase === 'checking'}
            className="flex h-14 flex-1 items-center justify-center gap-3 bg-ls-ink text-[17px] font-semibold text-ls-paper shadow-[3px_3px_0_0_rgb(var(--ls-mark))] disabled:bg-ls-rule disabled:text-ls-graphite disabled:shadow-none sm:max-w-[280px]"
          >
            {phase === 'checking'
              ? 'Checking…'
              : revealed || deferFeedback
                ? idx + 1 >= items.length
                  ? deferFeedback
                    ? 'Hand it in'
                    : 'See the set'
                  : 'Next'
                : 'Check'}
            {phase !== 'checking' && <ArrowRight aria-hidden className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function SetResults({
  title,
  items,
  results,
  pending,
  deferFeedback,
  againHref,
  doneHref,
  saveError,
}: {
  title: string;
  items: SessionItem[];
  results: (Result | null)[];
  pending: Promise<void>[];
  deferFeedback: boolean;
  againHref: string;
  doneHref: string;
  saveError: string | null;
}) {
  const [settled, setSettled] = React.useState(pending.length === 0);
  React.useEffect(() => {
    if (pending.length === 0) return;
    void Promise.allSettled(pending).then(() => setSettled(true));
  }, [pending]);

  if (!settled) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-20 text-center" role="status">
        <p className="plate text-ls-graphite">{title}</p>
        <p className="w-semi mt-3 text-[26px] font-bold">Marking your paper…</p>
      </div>
    );
  }

  const done = items.map((it, i) => ({ it, r: results[i] })).filter((x) => x.r);
  const right = done.filter((x) => x.r!.correct).length;
  const pct = done.length > 0 ? Math.round((right / done.length) * 100) : 0;
  const cold = done.filter((x) => x.r!.coldRead).length;
  const bySection = new Map<string, { title: string; right: number; n: number }>();
  for (const { it, r } of done) {
    const s = bySection.get(it.sectionId) ?? { title: it.sectionTitle, right: 0, n: 0 };
    s.n += 1;
    if (r!.correct) s.right += 1;
    bySection.set(it.sectionId, s);
  }
  const missed = done.filter((x) => !x.r!.correct);

  return (
    <div className="mx-auto max-w-[820px] px-4 pb-20 pt-8 sm:px-6">
      <p className="plate text-ls-graphite">{deferFeedback ? 'Your first reading' : title}</p>
      <h1 className="w-cond mt-3 text-[56px] font-extrabold uppercase leading-[0.9] sm:text-[72px]">
        <span className="readout font-bold normal-case">{right}</span>
        <span className="text-ls-graphite"> / {done.length}</span>
      </h1>
      <p className="readout mt-2 text-[14px] text-ls-graphite">
        {pct}% right · {cold} counted in full{missed.length > 0 ? ` · ${missed.length} to learn from` : ''}
      </p>
      {deferFeedback && (
        <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed">
          That&apos;s your baseline across the whole paper. Your exam mark on Today starts low on purpose:
          it only counts what you&apos;ve shown, and every section you work through adds to it. Your daily
          sets now go after the sections that need it first.
        </p>
      )}
      {(saveError || done.length < items.length) && (
        <p role="alert" className="mt-4 border border-ls-pen px-4 py-3 text-[15px] text-ls-pen">
          {items.length - done.length} answer{items.length - done.length === 1 ? '' : 's'} didn&apos;t save. Your
          other answers are recorded.
        </p>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <a
          href={doneHref}
          className="flex h-14 items-center justify-center gap-3 bg-ls-ink px-6 text-[17px] font-semibold text-ls-paper shadow-[3px_3px_0_0_rgb(var(--ls-mark))]"
        >
          {deferFeedback ? 'See my reading' : 'Back to Today'} <ArrowRight aria-hidden className="h-5 w-5" />
        </a>
        {!deferFeedback && (
          <a href={againHref} className="flex h-14 items-center justify-center border-[1.5px] border-ls-ink px-6 text-[16px] font-semibold">
            Another set like this
          </a>
        )}
      </div>

      <section aria-labelledby="by-section" className="mt-12">
        <h2 id="by-section" className="plate border-b-2 border-ls-ink pb-3">
          By section
        </h2>
        <ul>
          {[...bySection.values()].map((s) => (
            <li key={s.title} className="grid grid-cols-[1fr_auto] gap-4 border-b border-ls-rule py-3 text-[15px]">
              <span>{s.title}</span>
              <span className="readout">
                {s.right}/{s.n}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {missed.length > 0 && (
        <section aria-labelledby="missed" className="mt-12">
          <h2 id="missed" className="plate border-b-2 border-ls-ink pb-3">
            The ones you missed
          </h2>
          <ol>
            {missed.map(({ it, r }) => {
              const yours = it.order.indexOf(r!.selected);
              const ans = r!.answerIndex !== null ? it.order.indexOf(r!.answerIndex) : -1;
              return (
                <li key={it.question.id} className="border-b border-ls-rule py-6">
                  <p className="plate text-ls-graphite">{it.sectionTitle}</p>
                  <p className="w-semi mt-2 text-[19px] font-semibold leading-snug">
                    <TechnicalText text={it.question.stem} />
                  </p>
                  <p className="mt-3 text-[16px] text-ls-pen">
                    <span className="readout mr-2 text-[13px]">{L(yours)}</span>
                    <span className="line-through decoration-2">
                      <TechnicalText text={it.question.options[r!.selected] ?? ''} />
                    </span>
                  </p>
                  {ans >= 0 && r!.answerIndex !== null && (
                    <p className="mt-1.5 text-[16px]">
                      <span className="readout mr-2 text-[13px]">{L(ans)}</span>
                      <span className="mark">
                        <TechnicalText text={it.question.options[r!.answerIndex] ?? ''} />
                      </span>
                    </p>
                  )}
                  {r!.explanation && (
                    <div className="mt-3 text-[15px] leading-relaxed text-ls-graphite">
                      <TechnicalBlock text={r!.explanation} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
