'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { PAPER_META, PAPERS_BY_CLASS, type PaperCode } from '@/contracts';
import type { ClassLevel } from '@/contracts';
import { StepShell } from '../step-shell';
import { itemVariants, useReducedMotionSafe } from '../motion';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

/**
 * Step 0 — PAPER SELECTION (paper-first, per spec Domain 1 / C.4).
 *
 * Engineers think in papers ("I'm writing 3A1 in March"), not class levels.
 * Six paper cards, grouped 4th class → 3rd class. Selecting a paper determines
 * the class automatically. Name input slides in after selection.
 *
 * Mobile: stacked cards (full width, ≥54px per Fitts's Law).
 * Desktop: two column groups (4th / 3rd) each with their papers.
 */

const GROUP_LABEL: Partial<Record<ClassLevel, string>> = {
  '4th': '4th Class — the entry ticket',
  '3rd': '3rd Class — the job and the raise',
};

export function ExamSelectStep({
  defaultPaper,
  defaultName,
  defaultDate = '',
  today,
  onSubmit,
  pending,
}: {
  defaultPaper: PaperCode | null;
  defaultName: string;
  defaultDate?: string;
  /** Today (YYYY-MM-DD) — floors the exam-date picker (no past dates). */
  today: string;
  onSubmit: (targetClass: ClassLevel, paperCode: PaperCode, firstName: string, examDate: string) => void;
  pending: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const [selectedPaper, setSelectedPaper] = React.useState<PaperCode | null>(defaultPaper);
  const [name, setName] = React.useState(defaultName);
  const [examDate, setExamDate] = React.useState(defaultDate);

  const selectedMeta = selectedPaper ? PAPER_META[selectedPaper] : null;
  // Fix 7: an exam date is optional, but if entered it must be today or later.
  const dateError = examDate && examDate < today ? 'Pick today or a date in the future.' : undefined;
  const canSubmit = Boolean(selectedPaper) && name.trim().length > 0 && !dateError && !pending;

  // "real exam question" was an honesty leak (implies we hold SOPEEC content —
  // we ship original SOPEEC-STYLE questions); the dynamic paper code makes the
  // next-step reward specific to the paper just picked (goal-gradient).
  const ctaLabel = !selectedPaper
    ? 'Pick your paper above'
    : !name.trim()
      ? 'Enter your name to continue'
      : `Try a ${selectedPaper}-style exam question →`;

  const displayClasses: ClassLevel[] = ['4th', '3rd'];
  const allPapers = displayClasses.flatMap((cls) => (PAPERS_BY_CLASS[cls] ?? []) as PaperCode[]);
  const { onKeyDown, tabIndex } = useRadioGroupKeys(allPapers, selectedPaper, setSelectedPaper);

  return (
    <StepShell
      stepIndex={1}
      eyebrow="Your exam — no account, no card"
      title={
        <>
          Which <em className="not-italic text-accent-bright">paper</em> are you writing?
        </>
      }
      subtitle="Pick the exact paper you're studying for — I'll build your path around it."
      footer={
        <>
          <Button
            size="lg"
            fullWidth
            disabled={!canSubmit}
            loading={pending}
            onClick={() => {
              if (selectedPaper && selectedMeta && name.trim()) {
                onSubmit(selectedMeta.classLevel, selectedPaper, name.trim(), examDate);
              }
            }}
          >
            {ctaLabel}
          </Button>
          {/* The contract — exactly what the next screen costs and holds. */}
          <p className="text-center font-mono text-[11px] leading-relaxed tracking-[0.08em] text-on-iron-muted">
            Untimed · not scored · next: one {selectedPaper ?? 'exam'}-style question
          </p>
        </>
      }
    >
      {/* Desktop: the two class groups sit side by side (the code comment above has
          always described this, but no responsive classes existed — a single-column
          list stretched to the shared max-w-5xl container, leaving ~55-60% dead
          space inside every card). Mobile stays single-column. */}
      <div
        role="radiogroup"
        aria-label="Choose your paper"
        className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-start md:gap-8"
      >
        {displayClasses.map((cls) => {
          const papers = PAPERS_BY_CLASS[cls] ?? [];
          if (papers.length === 0) return null;
          return (
            <div key={cls} className="flex flex-col gap-2">
              {/* Explicit on-iron ink — these labels sit on the dark stage now. */}
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-on-iron-muted">
                {GROUP_LABEL[cls]}
              </p>
              <div className="flex flex-col gap-2">
                {(papers as PaperCode[]).map((code) => {
                  const meta = PAPER_META[code];
                  const selected = selectedPaper === code;
                  return (
                    <motion.button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={tabIndex(code)}
                      onKeyDown={(e) => onKeyDown(e, code)}
                      variants={reduced ? undefined : itemVariants}
                      whileTap={reduced ? undefined : { scale: 0.99 }}
                      onClick={() => setSelectedPaper(code)}
                      className={cn(
                        // Raised paper hardware on the iron stage — the plate lifts
                        // on hover, seats with a machined base edge when selected.
                        'relative flex min-h-[64px] items-center gap-4 rounded-xl border py-4 pl-5 pr-10 text-left',
                        'transition-[border-color,background-color,box-shadow] duration-fast',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron',
                        // NOT bg-accent-soft: that token is a translucent wash
                        // calibrated for paper — over iron it goes dark and the
                        // plate's ink text vanishes. The plate stays opaque paper;
                        // border + badge + base edge carry the selected state.
                        selected
                          ? 'border-accent bg-surface-1 shadow-lg'
                          : 'border-transparent bg-surface-1 shadow-md hover:border-accent hover:shadow-lg',
                      )}
                    >
                      {selected && (
                        <span
                          className="absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-accent"
                          aria-hidden
                        >
                          <Check className="h-3 w-3 text-white" />
                        </span>
                      )}
                      {selected && (
                        <span
                          aria-hidden
                          className="absolute inset-x-0 bottom-0 h-[3px] rounded-b-xl bg-accent"
                        />
                      )}
                      <div className="flex items-center gap-4">
                        <span className="shrink-0 font-mono text-[22px] font-bold leading-none text-text">
                          {code}
                        </span>
                        <span className="text-[14px] leading-snug text-text-secondary">
                          {meta.subject}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {selectedPaper && (
          <motion.div
            key="name-input"
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduced ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.6, 0.2, 1] }}
            className="overflow-hidden"
          >
            {/* Sign-on paper panel — integrated hardware, not a form appendix. */}
            <div className="rounded-2xl bg-surface-1 p-5 shadow-lg">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
                Sign on — {selectedPaper}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Input
                  label="First name"
                  name="firstName"
                  autoComplete="given-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex"
                  autoFocus
                />
                <Input
                  label="Exam date (optional)"
                  name="examDate"
                  type="date"
                  min={today}
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  hint="If you have a date booked — helps us pace your path."
                  error={dateError}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </StepShell>
  );
}
