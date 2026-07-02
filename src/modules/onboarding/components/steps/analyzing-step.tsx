'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle } from 'lucide-react';
import { Button, GaugeDial } from '@/components/ui';
import { DIAGNOSTIC_QUESTIONS } from '@/modules/auth/diagnostic';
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

/** Phase 1 — the instrument warming: an honest full-sweep calibration test. */
function WavePhase() {
  // Fix 2: focus the phase heading on mount so SR/keyboard users aren't dropped
  // to <body> when the analyzing beat appears.
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  // The needle sweeps up and back like a real gauge's startup deflection test —
  // no fake reading is ever displayed (showValue is off).
  const [sweep, setSweep] = React.useState(0);
  React.useEffect(() => {
    const up = setTimeout(() => setSweep(100), 150);
    const back = setTimeout(() => setSweep(0), 1900);
    return () => {
      clearTimeout(up);
      clearTimeout(back);
    };
  }, []);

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
        className="font-serif text-2xl font-semibold text-on-iron outline-none focus:outline-none"
      >
        Setting your first reading…
      </h1>

      {/* The warming instrument on its paper dock. */}
      <div className="mx-auto w-fit rounded-2xl bg-surface-1 px-6 pb-4 pt-5 shadow-lg">
        <GaugeDial
          value={sweep}
          size={176}
          showValue={false}
          zoneMode="readiness"
          aria-label="Calibration sweep — no reading yet"
        />
        <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-text-secondary">
          Full-sweep test — no reading yet
        </p>
      </div>

      <WarmingLedger />
    </motion.div>
  );
}

/**
 * The status ledger — three rows ticking through the three things the code
 * actually does in buildRevealFromAnswers. Honest, no invented telemetry.
 */
function WarmingLedger() {
  const [done, setDone] = React.useState(0);
  React.useEffect(() => {
    const timers = [1000, 2000, 3000].map((ms, i) => setTimeout(() => setDone(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  const rows = [
    `Reading your ${DIAGNOSTIC_QUESTIONS.length} answers`,
    'Weighing strong areas against weak',
    'Setting your starting needle',
  ];

  return (
    <div className="flex flex-col items-start gap-2" role="status" aria-label="Analyzing your diagnostic">
      {rows.map((label, i) => {
        const rowDone = done > i;
        return (
          <p
            key={label}
            className={`flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] ${
              rowDone ? 'text-on-iron' : 'text-on-iron-muted'
            }`}
          >
            {/* Fixed slot — the check fades in without shifting the row text
                (opacity only; no layout movement). */}
            <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center">
              {rowDone && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                </motion.span>
              )}
            </span>
            {label}
          </p>
        );
      })}
    </div>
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

      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col gap-2">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-serif text-2xl font-semibold text-on-iron outline-none focus:outline-none sm:text-[30px]"
          >
            Diagnostic complete.
          </h1>
          <p className="text-body text-on-iron-muted">
            {`You're ready to begin studying ${targetClassName}.`}
          </p>
          <p className="text-body text-on-iron-muted">
            Your learning path covers every SOPEEC objective for {targetClassName}, starting
            from the foundations and building to exam readiness.
          </p>
        </div>

        <Button size="lg" fullWidth onClick={onDone}>
          See your path &rarr;
        </Button>
        {/* The open loop — exactly what RevealStep renders. */}
        <p className="font-mono text-[11px] tracking-[0.08em] text-on-iron-muted">
          Next: your needle, your strongest area, your first focus
        </p>
      </div>
    </motion.div>
  );
}
