'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { FUNNEL_QUESTIONS, type FunnelPaper } from '@/data/funnel-questions';
import { PRICES_CAD } from '@/contracts';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { cn } from '@/lib/utils';
import { ChartRecorder } from '../chart-recorder';
import { LsLink } from '../ls-link';

/**
 * The hero IS the product: answer a sample question in the first second. Each answer
 * is marked like a paper (pen strike-through on a wrong pick, highlighter on the
 * right answer) and plotted on the chart recorder as a running score against the
 * 65% pass ring. After three, the bank offer appears in place, while the visitor
 * is mid-flow and has just felt how it works (commitment + goal gradient).
 *
 * Questions are the funnel's ILLUSTRATIVE samples and are labelled as samples.
 */
const ORDER: FunnelPaper[] = ['4A', '3A2', '4B', '3B1', '3A1', '3B2'];
const OFFER_AFTER = 3;
const letter = (i: number) => String.fromCharCode(65 + i);
const EASE = [0.6, 0, 0.2, 1] as const;

export function HeroQuiz({ totalQuestions }: { totalQuestions: number | null }) {
  const reduced = useReducedMotionSafe();
  const [idx, setIdx] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [results, setResults] = React.useState<boolean[]>([]);
  const [showOffer, setShowOffer] = React.useState(false);

  const q = FUNNEL_QUESTIONS[ORDER[idx]!];
  const revealed = picked !== null;
  const correctCount = results.filter(Boolean).length;
  const running = results.map((_, i) => {
    const upto = results.slice(0, i + 1);
    return Math.round((upto.filter(Boolean).length / upto.length) * 100);
  });
  const pct = running[running.length - 1] ?? null;
  const finished = idx >= ORDER.length - 1 && revealed;

  function choose(i: number) {
    if (revealed) return;
    setPicked(i);
    setResults((r) => [...r, i === q.answerIndex]);
  }
  function next() {
    if (results.length === OFFER_AFTER && !showOffer) {
      setShowOffer(true);
      return;
    }
    setShowOffer(false);
    setIdx((i) => Math.min(ORDER.length - 1, i + 1));
    setPicked(null);
  }

  const fade = reduced
    ? {}
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.28, ease: EASE } };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
      {/* The paper */}
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4 border-b border-ls-ink pb-3">
          <p className="plate text-ls-ink">
            Sample question {idx + 1}
            <span className="text-ls-graphite"> / {ORDER.length}</span>
          </p>
          <p className="plate text-ls-graphite">
            Paper {q.paper} · {q.classLevel} Class
          </p>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {showOffer ? (
            <motion.div key="offer" {...fade} className="py-8">
              <p className="readout text-[13px] text-ls-graphite">
                {correctCount}/{results.length} correct · {pct}%
              </p>
              <h2 className="w-semi mt-3 text-[34px] font-bold leading-[1.02] tracking-[-0.01em] sm:text-[44px]">
                {pct !== null && pct >= 65 ? (
                  <>
                    You&apos;re above the line on three.{' '}
                    <span className="mark">Prove it on {totalQuestions ? totalQuestions.toLocaleString('en-CA') : 'thousands'}.</span>
                  </>
                ) : (
                  <>
                    Now you know where you stand.{' '}
                    <span className="mark">The bank shows you why.</span>
                  </>
                )}
              </h2>
              <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-ls-graphite">
                Every question explained, served so you never see the same one twice until
                you&apos;ve seen the rest, and a readiness reading you can&apos;t fake.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
                <LsLink href="/subscribe?plan=monthly" size="lg" arrow meta={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`}>
                  Get the bank
                </LsLink>
                <button
                  type="button"
                  onClick={next}
                  className="min-h-11 text-[15px] font-medium text-ls-ink underline decoration-ls-ink/40 underline-offset-[5px] hover:decoration-ls-pen"
                >
                  Try {ORDER.length - OFFER_AFTER} more samples first
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key={`q-${idx}`} {...fade}>
              <p className="w-semi pt-6 text-[24px] font-semibold leading-[1.18] tracking-[-0.005em] sm:text-[30px] lg:text-[32px]">
                {q.stem}
              </p>
              <div role="group" aria-label="Answer options" className="mt-6 border-t border-ls-rule">
                {q.options.map((opt, i) => {
                  const isAnswer = i === q.answerIndex;
                  const isPicked = i === picked;
                  const struck = revealed && isPicked && !isAnswer;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => choose(i)}
                      disabled={revealed}
                      aria-pressed={isPicked}
                      className={cn(
                        'group flex min-h-[60px] w-full items-center gap-4 border-b border-ls-rule px-1 py-3 text-left text-[17px] leading-snug transition-colors duration-150 sm:text-[18px]',
                        !revealed && 'hover:bg-ls-sheet',
                        revealed && !isAnswer && !isPicked && 'text-ls-graphite',
                      )}
                    >
                      <span
                        className={cn(
                          'readout flex h-9 w-9 shrink-0 items-center justify-center border text-[14px] font-semibold',
                          revealed && isAnswer
                            ? 'border-ls-go bg-ls-go text-ls-paper'
                            : struck
                              ? 'border-ls-pen text-ls-pen'
                              : 'border-ls-ink/70 group-hover:border-ls-ink',
                        )}
                        aria-hidden="true"
                      >
                        {revealed && isAnswer ? <Check className="h-4 w-4" strokeWidth={3} /> : letter(i)}
                      </span>
                      <span
                        className={cn(
                          revealed && isAnswer && 'mark mark-draw font-semibold text-ls-ink',
                          struck && 'line-through decoration-ls-pen decoration-2',
                        )}
                        data-on={revealed && isAnswer ? 'true' : 'false'}
                      >
                        {opt}
                      </span>
                      {revealed && (isAnswer || isPicked) && (
                        <span className="sr-only">{isAnswer ? '(correct answer)' : '(your answer, incorrect)'}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div aria-live="polite">
                {revealed && (
                  <motion.div
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, delay: reduced ? 0 : 0.35 }}
                    className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr]"
                  >
                    <p
                      className={cn(
                        'plate h-fit w-fit px-2 py-1.5',
                        picked === q.answerIndex ? 'bg-ls-go text-ls-paper' : 'bg-ls-pen text-ls-paper',
                      )}
                    >
                      {picked === q.answerIndex ? 'Correct' : 'Not quite'}
                    </p>
                    <div className="max-w-[62ch] text-[16px] leading-relaxed text-ls-ink">
                      <p>{q.explanation}</p>
                      {picked !== null && picked !== q.answerIndex && q.distractorNotes[picked] && (
                        <p className="mt-3 border-l-2 border-ls-pen pl-4 text-ls-graphite">
                          <span className="font-semibold text-ls-ink">Why not {letter(picked)}: </span>
                          {q.distractorNotes[picked]}
                        </p>
                      )}
                      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                        {finished ? (
                          <LsLink href="/subscribe?plan=monthly" arrow meta={`$${PRICES_CAD.PRACTICE_MONTHLY}/mo`}>
                            Get the bank
                          </LsLink>
                        ) : (
                          <button
                            type="button"
                            onClick={next}
                            className="group inline-flex h-12 items-center gap-3 border-[1.5px] border-ls-ink px-5 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper"
                          >
                            Next question
                            <ArrowRight aria-hidden className="h-4 w-4" strokeWidth={2.25} />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* The instrument */}
      <div className="flex min-w-0 flex-col items-center lg:items-stretch">
        <div className="w-full border border-ls-ink bg-ls-sheet p-5 sm:p-7">
          <div className="flex items-baseline justify-between border-b border-ls-ink/20 pb-3">
            <p className="plate">Your trace</p>
            <p className="readout text-[13px] text-ls-graphite">
              {results.length === 0 ? 'waiting for first answer' : `${correctCount}/${results.length} · ${pct}%`}
            </p>
          </div>
          <div className="flex justify-center py-4">
            <ChartRecorder
              values={running}
              slots={ORDER.length}
              slotLabels={ORDER.map((_, i) => `Q${i + 1}`)}
              size={380}
              label={
                results.length === 0
                  ? 'Chart recorder, empty until you answer a sample question. The pass mark ring is at 65 percent.'
                  : `Your running score is ${pct} percent after ${results.length} answers; the pass mark is 65 percent.`
              }
            />
          </div>
          <p className="text-[14px] leading-relaxed text-ls-graphite">
            Boiler rooms log on paper discs like this one. Inside the bank, yours charts your
            readiness every day against the <span className="font-semibold text-ls-blue">65% pass line</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
