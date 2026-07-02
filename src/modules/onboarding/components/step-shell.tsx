'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  stepVariants,
  itemVariants,
  useReducedMotionSafe,
  useHasMounted,
  useFocusOnMount,
} from './motion';

/**
 * StepShell — the single frame every onboarding step renders inside, so the
 * journey reads as ONE continuous experience: a quiet step counter, an animated
 * progress rail, the instructor eyebrow, a serif headline, an optional subhead,
 * then the step body. Honors prefers-reduced-motion (renders the final state with
 * no transition). This is the design-language anchor — build steps INSIDE it.
 */

/**
 * The canonical funnel step order. The rail has one stop per step, so the counter
 * and progress rail stay internally consistent: index N of ONBOARDING_STEPS maps
 * to "N / RAIL_STOPS". All seven steps (incl. analyzing + email) live here so the
 * model is single-sourced — see RAIL_STOPS, derived from this list.
 */
export const ONBOARDING_STEPS = [
  'exam_select', // 1
  'hook_question', // 2
  'calibrate', // 3
  'analyzing', // 4
  'reveal', // 5
  'price', // 6
  'email', // 7
] as const;
export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];

/** Total rail stops — one per step, so the "N / 7" counter and rail never drift. */
export const RAIL_STOPS = ONBOARDING_STEPS.length;

/**
 * StepProgress — the shared header (instructor eyebrow + "N / 7" counter + the
 * animated rail). Rendered inside StepShell for the form-style steps, and stand-
 * alone by the analyzing beat (which has its own centered layout) so the SAME
 * counter and rail advance continuously across all seven steps.
 */
export function StepProgress({ stepIndex, eyebrow }: { stepIndex: number; eyebrow?: string }) {
  const reduced = useReducedMotionSafe();
  const mounted = useHasMounted();
  const animateIn = mounted && !reduced;
  const clamped = Math.min(stepIndex, RAIL_STOPS);
  const pct = Math.round((clamped / RAIL_STOPS) * 100);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        {eyebrow ? (
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-on-iron-muted">
            <span aria-hidden="true" className="h-[3px] w-3.5 bg-danger" />
            {eyebrow}
          </p>
        ) : (
          <span />
        )}
        {/* shrink-0 + nowrap: long eyebrows ("Calibrating your baseline") squeezed
            this counter into a wrapped "3 /\n7" at 375px. */}
        <span className="shrink-0 whitespace-nowrap pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-on-iron-muted">
          Step {clamped}&nbsp;/&nbsp;{RAIL_STOPS}
        </span>
      </div>
      {/* The redline rail — 3px machined edge, no rounding: the accent-bright fill
          advances over engraved stop ticks, one per step (ControlBand's bottom-edge
          language). */}
      <div
        className="relative h-[3px] w-full overflow-hidden bg-iron-700"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Onboarding progress"
      >
        <motion.div
          // Solid forge fill, not the accent->success gradient: raw-RGB interpolation
          // between orange and green desaturates through a muddy brown midpoint (a
          // known near-complementary-hue artifact), and this is a STEP counter, not
          // a mastery/success indicator, so a single brand color reads more correctly.
          className="h-full bg-accent-bright"
          initial={animateIn ? { width: 0 } : false}
          animate={{ width: `${pct}%` }}
          transition={reduced ? { duration: 0 } : { duration: 0.5, ease: [0.2, 0.6, 0.2, 1] }}
        />
        <RailStops />
      </div>
    </div>
  );
}

/** Engraved stop ticks the redline passes — one cell per rail stop. */
function RailStops() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 grid"
      style={{ gridTemplateColumns: `repeat(${RAIL_STOPS}, 1fr)` }}
    >
      {Array.from({ length: RAIL_STOPS }, (_, i) => (
        <div key={i} className="border-r border-iron/60 last:border-r-0" />
      ))}
    </div>
  );
}

export interface StepShellProps {
  /** 1-based position for the progress rail. */
  stepIndex: number;
  /** Small instructor eyebrow above the title (e.g. "The Chief · Step 1"). */
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  /** Bottom-anchored action region (Fitts's Law — primary action in thumb zone). */
  footer?: React.ReactNode;
  className?: string;
  /**
   * Move focus to the heading on mount (WCAG 2.4.3) so each transition doesn't
   * reset SR/keyboard users to <body>. Steps that want focus on a specific field
   * (e.g. the email step autofocuses its email input) pass `false`.
   */
  focusTitleOnMount?: boolean;
  /** Engraved mono readout rail, lg-only, sits right of the title. */
  meta?: React.ReactNode;
}

export function StepShell({
  stepIndex,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  className,
  focusTitleOnMount = true,
  meta,
}: StepShellProps) {
  const reduced = useReducedMotionSafe();
  const mounted = useHasMounted();
  // RENDER RELIABILITY: default VISIBLE. On the server, the first client paint,
  // no-JS, and reduced-motion we render the final state (initial={false}) so a step
  // is NEVER blank waiting on hydration. The opacity:0 → enter rise only kicks in
  // once mounted, so step-to-step transitions still animate (the already-mounted
  // first step won't re-fire `initial`, so there's no flash).
  const animateIn = mounted && !reduced;
  // Fix 2 (WCAG 2.4.3): land focus on the step heading on mount, centralized here
  // so every StepShell step gets it for free.
  const titleRef = useFocusOnMount<HTMLHeadingElement>(focusTitleOnMount);

  return (
    <motion.section
      variants={stepVariants}
      initial={animateIn ? 'initial' : false}
      animate={reduced ? false : 'enter'}
      exit={reduced ? undefined : 'exit'}
      className={cn('flex w-full flex-col gap-6', className)}
    >
      <motion.div variants={reduced ? undefined : itemVariants}>
        <StepProgress stepIndex={stepIndex} eyebrow={eyebrow} />
      </motion.div>

      <motion.div
        variants={reduced ? undefined : itemVariants}
        className="flex flex-col gap-2 lg:grid lg:grid-cols-[1fr_auto] lg:items-end lg:gap-10"
      >
        {/* Explicit text-on-iron: globals paints h1 in ink, invisible on iron. */}
        <div className="flex flex-col gap-2">
          <h1
            ref={titleRef}
            tabIndex={-1}
            className="max-w-[24ch] font-serif text-[26px] font-semibold leading-[1.12] tracking-tight text-on-iron outline-none focus:outline-none sm:text-[32px] [text-wrap:balance]"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="max-w-[52ch] text-[15px] leading-relaxed text-on-iron-muted">{subtitle}</p>
          )}
        </div>
        {meta && <div className="hidden lg:block">{meta}</div>}
      </motion.div>

      {/* Bottom padding on mobile reserves room for the sticky footer below, so the
          last bit of scrollable content is never hidden underneath it. */}
      <motion.div
        variants={reduced ? undefined : itemVariants}
        className={cn('flex flex-col gap-5', footer && 'pb-24 sm:pb-0')}
      >
        {children}
      </motion.div>

      {footer && (
        <motion.div
          variants={reduced ? undefined : itemVariants}
          // Sticky + scrim on mobile (Fitts's Law thumb zone — the primary action was
          // previously normal document flow, buried below the full option list with
          // no way to reach it without scrolling past everything). Static on sm+,
          // where the step fits comfortably without needing a fixed bar.
          // SOLID face behind the buttons (sweep #19): the old single gradient
          // faded to transparent exactly where the CTA's top half sat, so the
          // underlying option cards' text bled through the disabled button and
          // read as a rendering glitch. The fade now lives in its own thin strip
          // ABOVE the solid footer.
          className={cn(
            'fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 bg-iron px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3',
            'before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-iron before:to-transparent',
            'sm:static sm:mt-1 sm:bg-transparent sm:p-0 sm:before:hidden',
          )}
        >
          {footer}
        </motion.div>
      )}
    </motion.section>
  );
}
