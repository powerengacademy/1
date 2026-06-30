'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui';
import { StepProgress } from '../step-shell';
import { useReducedMotionSafe, useFocusOnMount } from '../motion';

/**
 * Step 3 — ANALYZING BEAT.
 *
 * Fix 1: Two-phase component:
 *   Phase 1 (0–3.5 s): color-wave animation + "Analyzing your diagnostic…"
 *   Phase 2 (3.5 s+): result screen with green checkmark + body copy + CTA
 *
 * The diagnostic does NOT affect the path — it creates investment.
 * Copy: "You're ready to begin studying [Class Name]." — no scoring language.
 * CTA: "See your path →" calls onDone().
 *
 * Reduced motion: skip wave, show result immediately, still require CTA click.
 */
export function AnalyzingStep({
  targetClassName,
  onDone,
}: {
  targetClassName: string;
  onDone: () => void;
}) {
  const reduced = useReducedMotionSafe();
  const [phase, setPhase] = React.useState<'wave' | 'result'>(reduced ? 'result' : 'wave');

  React.useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setPhase('result'), 3500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // Fix 1: render the SAME counter + rail as every other step (analyzing = 4/7),
    // so progress advances continuously through the analyzing beat.
    <div className="flex w-full flex-col gap-6">
      <StepProgress stepIndex={4} eyebrow="Analyzing" />
      <div className="flex min-h-[44vh] flex-col items-center justify-center gap-8 text-center">
        <AnimatePresence mode="wait">
          {phase === 'wave' ? (
            <WavePhase key="wave" />
          ) : (
            <ResultPhase
              key="result"
              targetClassName={targetClassName}
              onDone={onDone}
              reduced={reduced}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Phase 1 — color wave + label */
function WavePhase() {
  // Fix 2: focus the phase heading on mount so SR/keyboard users aren't dropped
  // to <body> when the analyzing beat appears.
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  return (
    <motion.div
      key="wave-inner"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="flex w-full flex-col items-center gap-6"
    >
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-serif text-2xl font-semibold text-text outline-none focus:outline-none"
      >
        Architecting your learning path…
      </h1>

      {/* Horizontal gradient wave */}
      <div className="relative h-2 w-full max-w-xs overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className="absolute top-0 h-full"
          style={{
            width: '80%',
            background:
              'linear-gradient(to right, var(--color-accent-bright), var(--color-accent), var(--color-accent-bright))',
          }}
          initial={{ x: '-100%' }}
          animate={{ x: '160%' }}
          transition={{ duration: 1.4, ease: 'linear', repeat: Infinity }}
        />
      </div>
    </motion.div>
  );
}

/** Phase 2 — result screen */
function ResultPhase({
  targetClassName,
  onDone,
  reduced,
}: {
  targetClassName: string;
  onDone: () => void;
  reduced: boolean;
}) {
  // Fix 2: shift focus to the result heading when the beat resolves.
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  return (
    <motion.div
      key="result-inner"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center gap-6"
    >
      {/* Green checkmark — spring scale-in */}
      <motion.div
        initial={reduced ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }
        }
      >
        <CheckCircle
          className="h-16 w-16 text-success"
          aria-hidden="true"
          strokeWidth={1.5}
        />
      </motion.div>

      <div className="flex flex-col gap-2">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-2xl font-semibold text-text outline-none focus:outline-none sm:text-[30px]"
        >
          Diagnostic complete.
        </h1>
        <p className="text-body text-text-secondary">
          {`You're ready to begin studying ${targetClassName}.`}
        </p>
        <p className="text-body text-text-secondary">
          Your learning path covers every SOPEEC objective for {targetClassName}, starting
          from the foundations and building to exam readiness.
        </p>
      </div>

      <Button size="lg" fullWidth onClick={onDone}>
        See your path &rarr;
      </Button>
    </motion.div>
  );
}
