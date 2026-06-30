'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, Callout, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { CLASS_LEVELS, type ClassLevel } from '@/contracts';
import { CLASS_LEVEL_LABELS } from '@/modules/auth/diagnostic';
import { CLASS_CAREER_FRAMING } from '../../personas';
import { validateTargetDate, type DateVerdict } from '../../pacing';
import { StepShell } from '../step-shell';
import { itemVariants, useReducedMotionSafe } from '../motion';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';

/**
 * Steps 3+4 — CHOOSE CLASS then SET TARGET DATE, in one coherent screen. Each
 * class shows a one-line career framing (what it unlocks). The date is an HONEST
 * negotiation: the client previews validateTargetDate so an impossible date is
 * met with the truth and a proposed realistic date BEFORE submit — no surprises.
 */

// Classes offered up front (specialty tickets stay out of the primary ladder).
const PRIMARY_CLASSES = CLASS_LEVELS.filter((c) =>
  ['5th', '4th', '3rd', '2nd', '1st'].includes(c),
) as ClassLevel[];

export function ClassDateStep({
  firstName,
  defaultClass,
  defaultDate,
  today,
  onSubmit,
  onBack,
  pending,
  error,
}: {
  firstName: string;
  defaultClass: ClassLevel | null;
  defaultDate: string;
  today: string;
  onSubmit: (targetClass: ClassLevel, targetDate: string) => void;
  onBack: () => void;
  pending: boolean;
  error?: string;
}) {
  const reduced = useReducedMotionSafe();
  const [targetClass, setTargetClass] = React.useState<ClassLevel | null>(defaultClass);
  const [date, setDate] = React.useState(defaultDate);
  const name = firstName.trim();

  // Honest preview: pre-diagnostic we don't know readiness, so use 0 (the most
  // conservative — the floor still dominates). Mirrors the server check.
  const verdict: DateVerdict | null = React.useMemo(() => {
    if (!targetClass || !date) return null;
    return validateTargetDate({ classLevel: targetClass, readiness: 0, from: today }, date);
  }, [targetClass, date, today]);

  const canContinue = Boolean(targetClass) && !pending;
  const { onKeyDown, tabIndex } = useRadioGroupKeys(PRIMARY_CLASSES, targetClass, setTargetClass);

  return (
    <StepShell
      stepIndex={3}
      eyebrow="Your target"
      title={name ? `Which ticket are we earning, ${name}?` : 'Which ticket are we earning?'}
      subtitle="Pick the class you're working toward. I'll tell you straight what it takes."
      footer={
        <>
          <Button
            size="lg"
            fullWidth
            disabled={!canContinue}
            loading={pending}
            onClick={() => targetClass && onSubmit(targetClass, date)}
          >
            {targetClass ? 'Calibrate my starting point' : 'Choose a class'}
          </Button>
          <Button variant="ghost" size="sm" fullWidth onClick={onBack} disabled={pending}>
            Back
          </Button>
        </>
      }
    >
      {error && (
        <Callout tone="fault" role="alert">
          {error}
        </Callout>
      )}

      <div role="radiogroup" aria-label="Target class" className="flex flex-col gap-2.5">
        {PRIMARY_CLASSES.map((level, i) => {
          const selected = targetClass === level;
          return (
            <motion.button
              key={level}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={tabIndex(level)}
              onKeyDown={(e) => onKeyDown(e, level)}
              variants={reduced ? undefined : itemVariants}
              whileTap={reduced ? undefined : { scale: 0.99 }}
              onClick={() => setTargetClass(level)}
              className={cn(
                'flex flex-col gap-0.5 rounded-xl border px-5 py-3.5 text-left transition-[border-color,background-color] duration-fast',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                selected
                  ? 'border-accent bg-accent-soft'
                  : 'border-border bg-surface-1 hover:border-accent',
              )}
            >
              <span className="font-serif text-h3 font-semibold text-text">
                {CLASS_LEVEL_LABELS[level]}
              </span>
              <span className="text-body text-text-secondary">{CLASS_CAREER_FRAMING[level]}</span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {targetClass && (
          <motion.div
            key="date"
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduced ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.6, 0.2, 1] }}
            className="flex flex-col gap-3 overflow-hidden"
          >
            <Input
              label="When do you want to be certified by? (optional)"
              type="date"
              name="targetDate"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {verdict && verdict.ok === false && (
              <Callout tone="amber" role="status">
                <span className="font-semibold">A straight word on timing. </span>
                {verdict.message}{' '}
                <button
                  type="button"
                  className="font-semibold text-accent underline underline-offset-2"
                  onClick={() => setDate(verdict.proposedDate)}
                >
                  Use {verdict.proposedDate}
                </button>
              </Callout>
            )}
            {verdict && verdict.ok === true && date && (
              <Callout tone="live" role="status">
                That&apos;s a realistic target — enough runway to pass properly. Let&apos;s see where you&apos;re
                starting from.
              </Callout>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </StepShell>
  );
}
