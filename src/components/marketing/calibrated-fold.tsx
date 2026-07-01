'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { CONTENT_FACTS, formatCount } from '@/contracts';
import { HERO_QUESTION } from '@/data/hero-question';

/**
 * CALIBRATED S1 — the fold: one real question, answerable in the first five
 * seconds, with the guarantee-led headline and the micro-contract in view.
 * Warm Paper, no video, no card-over-photo: the question card IS the hero.
 *
 * The pinned bottom CTA bar is present FROM LOAD on mobile (thumb-zone,
 * objection killed in the microcopy) and morphs after the visitor answers —
 * the funnel visibly begins before they've left the fold. Desktop renders the
 * same content in a 12-col split (copy left, live card right).
 */

/** Fires once when the visitor answers the hero question (used for the CTA morph). */
function useAnswered() {
  const [picked, setPicked] = React.useState<number | null>(null);
  return { picked, setPicked, answered: picked !== null };
}

export function CalibratedFold() {
  const reduced = useReducedMotionSafe();
  const { picked, setPicked, answered } = useAnswered();
  const correct = picked === HERO_QUESTION.answerIndex;

  return (
    <section className="relative bg-bg">
      <div className="mx-auto grid max-w-content items-start gap-10 px-5 pb-10 pt-10 sm:pt-14 lg:grid-cols-2 lg:gap-16 lg:pb-20">
        {/* ---- Copy column ---- */}
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-2 whitespace-nowrap font-mono text-[10px] uppercase tracking-label text-text-muted sm:text-[11px]">
            <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            SOPEEC-standard prep · 4th &amp; 3rd live now
          </p>
          <h1 className="font-serif text-[clamp(2.5rem,8.5vw,4.5rem)] font-semibold leading-[1.05] tracking-[-0.015em] text-text [text-wrap:balance]">
            Never pay us to fail<span className="text-accent">.</span>
          </h1>
          <p className="max-w-md text-[16px] leading-[1.5] text-text-secondary">
            {formatCount(CONTENT_FACTS.questionCount)} audited questions.{' '}
            {CONTENT_FACTS.lessonCount} lessons. A readiness score that won&apos;t flatter you.
            Here&apos;s your first question — no signup.
          </p>
        </div>

        {/* ---- The live question card (LCP element) ---- */}
        <div className="w-full">
          <div className="rounded-xl border border-border bg-surface-1 p-4 shadow-card sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-label text-text-muted">
                {HERO_QUESTION.header}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-label text-accent">
                1 of {formatCount(CONTENT_FACTS.questionCount)}
              </span>
            </div>
            <p className="mb-4 text-[16px] font-medium leading-[1.5] text-text" id="hero-q-stem">
              {HERO_QUESTION.stem}
            </p>
            <div role="radiogroup" aria-labelledby="hero-q-stem" className="flex flex-col gap-2">
              {HERO_QUESTION.options.map((opt, i) => {
                const isPick = picked === i;
                const isRight = i === HERO_QUESTION.answerIndex;
                const state =
                  picked === null ? 'idle' : isRight ? 'right' : isPick ? 'wrong' : 'dim';
                return (
                  <motion.button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={isPick}
                    disabled={answered}
                    onClick={() => setPicked(i)}
                    animate={
                      !reduced && state === 'wrong' ? { x: [0, -4, 4, -4, 4, 0] } : { x: 0 }
                    }
                    transition={{ duration: 0.35 }}
                    className={cn(
                      'flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-[15px] transition-colors duration-fast',
                      state === 'idle' &&
                        'border-border bg-surface-1 text-text hover:border-accent',
                      state === 'right' && 'border-success bg-success-soft text-text',
                      state === 'wrong' && 'border-danger bg-danger-soft text-text',
                      state === 'dim' && 'border-border bg-surface-1 text-text-muted opacity-60',
                      'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-[12px] font-semibold',
                        state === 'right'
                          ? 'bg-success text-white'
                          : state === 'wrong'
                            ? 'bg-danger text-white'
                            : 'bg-surface-2 text-text-secondary',
                      )}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="font-mono tabular-nums">{opt}</span>
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence>
              {answered && picked !== null && (
                <motion.div
                  key="drawer"
                  initial={reduced ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <div
                    className={cn(
                      'mt-3 rounded-md border-l-[3px] px-3.5 py-3',
                      correct ? 'border-l-success bg-success-soft' : 'border-l-danger bg-danger-soft',
                    )}
                    role="status"
                  >
                    <p className="mb-1 font-mono text-[10px] uppercase tracking-label text-text-muted">
                      {correct ? 'Correct — and checkable' : 'Why this one trapped you'}
                    </p>
                    <p className="text-[14px] leading-[1.55] text-text-secondary">
                      {HERO_QUESTION.notes[picked]}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <Link
                        href={HERO_QUESTION.verifyHref}
                        className="font-medium text-accent underline underline-offset-4"
                      >
                        {HERO_QUESTION.verifyLabel}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setPicked(null)}
                        className="min-h-[44px] text-[13px] font-medium text-text-muted underline underline-offset-4"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Desktop inline CTA (the pinned bar is mobile-only). */}
          <div className="mt-5 hidden items-center gap-4 lg:flex">
            <Link
              href="/onboarding"
              className="inline-flex h-14 flex-1 items-center justify-center rounded-lg bg-accent px-6 text-[17px] font-semibold text-text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {answered ? 'Keep going — 6-question placement, free' : 'Start free — no card, no catch'}
            </Link>
          </div>
          <p className="mt-3 hidden text-center font-mono text-[10px] uppercase tracking-label text-text-muted lg:block">
            No card. No email until you see your number.
          </p>
        </div>
      </div>

      {/* ---- Pinned bottom CTA bar — mobile, from load (thumb-zone contract). ---- */}
      {/* Opaque (not /95): the dark S2 section scrolling beneath a translucent
          bar muddied the microcopy line. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <Link
          href="/onboarding"
          className="flex h-14 w-full items-center justify-center rounded-lg bg-accent text-[17px] font-semibold text-text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={answered ? 'after' : 'before'}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {answered ? (
                'Keep going — 6-question placement, free'
              ) : (
                <>
                  Start{' '}
                  <span className="relative">
                    free
                    <span
                      aria-hidden
                      className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-full bg-danger"
                    />
                  </span>{' '}
                  — no card, no catch
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </Link>
        <p className="mt-1.5 text-center font-mono text-[10px] uppercase tracking-label text-text-muted">
          No card. No email until you see your number.
        </p>
      </div>
    </section>
  );
}
