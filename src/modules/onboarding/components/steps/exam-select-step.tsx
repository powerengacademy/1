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
      eyebrow="Your exam"
      title="Which paper are you writing?"
      subtitle="Pick the exact paper you're studying for — I'll build your path around it."
      footer={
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
              <p className="font-mono text-label uppercase tracking-label text-text-muted">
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
                        'relative flex min-h-[64px] items-center gap-4 rounded-xl border py-4 pl-5 pr-10 text-left',
                        'transition-[border-color,background-color] duration-fast',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                        selected
                          ? 'border-accent bg-accent-soft'
                          : 'border-border bg-surface-1 hover:border-accent',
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
                      <div className="flex items-center gap-4">
                        <span className="shrink-0 font-mono text-h3 font-bold text-text">
                          {code}
                        </span>
                        <span className="text-body text-text-secondary">{meta.subject}</span>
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
            className="flex flex-col gap-3 overflow-hidden"
          >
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
          </motion.div>
        )}
      </AnimatePresence>
    </StepShell>
  );
}
