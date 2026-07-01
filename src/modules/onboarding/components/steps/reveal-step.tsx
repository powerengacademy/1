'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Button, Callout } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { ClassLevel } from '@/contracts';
import { getClassCurriculum, type CurriculumChapter } from '@/data/curriculum';
import { addWeeksIso, GRIND_FLOOR_WEEKS, validateTargetDate } from '../../pacing';
import type { RevealData, RevealMilestone } from '../../reveal-data';
import { useRadioGroupKeys } from '@/lib/a11y/use-radio-group';
import { PathViz } from '../path-viz';
import { StepShell } from '../step-shell';
import { useReducedMotionSafe } from '../motion';

/** Chapters → vertical-route milestones (+ the exam-ready summit) for PathViz. */
function routeMilestones(chapters: CurriculumChapter[]): RevealMilestone[] {
  return [
    ...chapters.map((c) => ({ id: c.id, kind: 'chapter' as const, title: c.title })),
    { id: 'exam-ready', kind: 'ready' as const, title: 'Exam Ready' },
  ];
}

/**
 * Step 5 — PATHWAY REVEAL.
 *
 * Fix 1: renders through StepShell (stepIndex 5) so the same counter + animated
 *         rail advance continuously; the bespoke "Step 5 of 7" label is gone.
 * Fix 2 (route): Horizontal animated route (subway-map style) — every chapter in
 *         order, connecting line draws L→R, nodes pop in sequentially.
 * Fix 3 (pace + date): pace calculation uses studyHours from static curriculum
 *         data (not the readiness formula); live-updates on slider drag. The
 *         COMPUTED date is the "projected ready date", never "your target exam
 *         date". When the learner booked an exam date we show it as their booked
 *         date and warn honestly (validateTargetDate) when the pace can't reach it.
 * Fix 6: No diagnostic score effects — path is identical for all learners.
 *
 * onContinue(hoursPerWeek) passes the chosen pace to the price step.
 */

const PRESETS = [
  { label: 'Steady', hours: 4, sub: '~4 hrs/week' },
  { label: 'Focused', hours: 7, sub: '~7 hrs/week' },
  { label: 'Intensive', hours: 12, sub: '~12 hrs/week' },
] as const;

function fmtMonthYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function fmtFullDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function RevealStep({
  data,
  today,
  onContinue,
}: {
  data: RevealData;
  today: string;
  onContinue: (hoursPerWeek: number) => void;
}) {
  const reduced = useReducedMotionSafe();
  const [hoursPerWeek, setHoursPerWeek] = React.useState(7);

  // WAI-ARIA radiogroup keyboard support for the pace presets (rank 12). Values are
  // the preset hours as strings; when the slider sets an off-preset value, selected
  // is null so the first preset stays tabbable (entry point) with nothing checked.
  const paceValues = React.useMemo(() => PRESETS.map((p) => String(p.hours)), []);
  const selectedPace = paceValues.includes(String(hoursPerWeek)) ? String(hoursPerWeek) : null;
  const pace = useRadioGroupKeys(paceValues, selectedPace, (v) => setHoursPerWeek(Number(v)));

  const targetClass = data.targetClass as ClassLevel;
  const curriculum = getClassCurriculum(targetClass);
  const { studyHours, chapters, totalObjectives } = curriculum;

  // Fix 3: simple formula from spec — no complex readiness weighting.
  const floorWeeks = GRIND_FLOOR_WEEKS[targetClass] ?? 8;
  const rawWeeks = Math.ceil(studyHours / hoursPerWeek);
  const weeks = Math.max(floorWeeks, rawWeeks);
  // The COMPUTED finish at the chosen pace — a PROJECTION, not the booked date.
  const projectedReadyDate = addWeeksIso(today, weeks);

  // Fix 3: honor a booked exam date when the learner entered one.
  const bookedDate = data.targetDate;
  // Honest engine check: is the booked date even physically reachable (the
  // soonest realistic, intense pace)? Uses the diagnostic-derived readiness.
  const verdict = bookedDate
    ? validateTargetDate({ classLevel: targetClass, readiness: data.readiness, from: today }, bookedDate)
    : null;
  const bookedTooSoon = verdict !== null && !verdict.ok;
  // The date is reachable in principle, but the CURRENTLY chosen pace overshoots it.
  const missesBookedAtThisPace =
    bookedDate !== null && !bookedTooSoon && projectedReadyDate > bookedDate;

  return (
    <StepShell
      stepIndex={5}
      eyebrow="Your path"
      title={
        data.firstName
          ? `Here's your path to your ${data.className}, ${data.firstName}.`
          : `Here's your path to your ${data.className}.`
      }
      footer={
        <Button size="lg" fullWidth onClick={() => onContinue(hoursPerWeek)}>
          See my study plan
        </Button>
      }
    >
      {/* The route to the ticket. Mobile-PRIMARY (rank 4): a vertical PathViz that
          scales to 100% width with full, legible labels (no side-scroll, no 9px
          truncation); the horizontal subway strip is reserved for sm+ where it fits. */}
      <div className="flex flex-col gap-3">
        <span className="font-mono text-label uppercase tracking-label text-text-muted">
          Your route to the ticket
        </span>
        <div className="sm:hidden">
          <PathViz milestones={routeMilestones(chapters)} />
        </div>
        <div className="hidden sm:block">
          <HorizontalRoute chapters={chapters} reduced={reduced} />
        </div>
        <p className="text-[14px] leading-normal text-text-secondary">
          {chapters.length} chapters &middot; {totalObjectives} objectives &middot; Your adaptive
          tutor at every step
        </p>
      </div>

      {/* Fix 3: Pace selection with corrected calculation */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-xl font-semibold text-text">Set your pace</h2>
          <p className="text-body text-text-secondary">
            Pick a preset or drag the slider — the finish date updates live.
          </p>
        </div>

        {/* 3 preset cards */}
        <div role="radiogroup" aria-label="Study pace" className="grid gap-3 sm:grid-cols-3">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              role="radio"
              aria-checked={hoursPerWeek === p.hours}
              tabIndex={pace.tabIndex(String(p.hours))}
              onKeyDown={(e) => pace.onKeyDown(e, String(p.hours))}
              onClick={() => setHoursPerWeek(p.hours)}
              className={cn(
                'flex flex-col gap-0.5 rounded-xl border px-4 py-3 text-left transition-[border-color,background-color] duration-fast',
                'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                hoursPerWeek === p.hours
                  ? 'border-accent bg-accent-soft shadow-soft'
                  : 'border-border bg-surface-1 hover:border-accent',
              )}
            >
              <span className="font-serif text-h3 font-semibold text-text">{p.label}</span>
              <span className="text-label text-text-secondary">{p.sub}</span>
            </button>
          ))}
        </div>

        {/* Slider */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="hrs-slider" className="text-label font-semibold text-text">
              {hoursPerWeek} hrs/week
            </label>
            <span className="font-mono text-label text-text-muted">2 – 20 hrs</span>
          </div>
          <input
            id="hrs-slider"
            type="range"
            min={2}
            max={20}
            step={1}
            value={hoursPerWeek}
            onChange={(e) => setHoursPerWeek(Number(e.target.value))}
            className="w-full accent-accent"
          />
        </div>

        {/* Fix 3: Live projection — an encouraging milestone, so use the positive
            "live" tone (amber is reserved for the needs-work/caution warnings below). */}
        <Callout tone="live" role="status" aria-live="polite">
          At {hoursPerWeek} hrs/week — exam-ready in approximately{' '}
          <span className="font-semibold">{weeks} weeks</span>.
          <br />
          <span className="font-semibold">
            Projected ready date: {fmtMonthYear(projectedReadyDate)}
          </span>
          {bookedDate && (
            <>
              <br />
              Your booked exam date:{' '}
              <span className="font-semibold">{fmtFullDate(bookedDate)}</span>
            </>
          )}
        </Callout>

        {/* Fix 3: honest warnings about the booked date — caution (amber) tone. */}
        {bookedTooSoon && verdict !== null && !verdict.ok && (
          <Callout tone="amber" role="status" aria-live="polite">
            {verdict.message}
          </Callout>
        )}
        {missesBookedAtThisPace && (
          <Callout tone="amber" role="status" aria-live="polite">
            At {hoursPerWeek} hrs/week you&rsquo;d be ready around{' '}
            <span className="font-semibold">{fmtMonthYear(projectedReadyDate)}</span> — after your
            booked exam date. Increase your weekly hours to be ready in time.
          </Callout>
        )}
      </div>
    </StepShell>
  );
}

/** Horizontal animated route — subway-map style. Fix 2. */
function HorizontalRoute({
  chapters,
  reduced,
}: {
  chapters: CurriculumChapter[];
  reduced: boolean;
}) {
  const nodes: Array<{ id: string; title: string; isReady: boolean }> = [
    ...chapters.map((c) => ({ ...c, isReady: false })),
    { id: 'exam-ready', title: 'Exam Ready', isReady: true },
  ];
  const N = nodes.length;

  const NODE_SPACING = 88; // px between node centers
  const PAD = 44; // px padding each side
  const CY = 28; // circle center y
  const R = 16; // circle radius
  const R_LAST = 20; // exam-ready circle radius
  const LABEL_Y = CY + R_LAST + 18; // label baseline y
  const SVG_W = PAD * 2 + (N - 1) * NODE_SPACING;
  const SVG_H = LABEL_Y + 8;
  const LINE_DURATION = 1.5;

  const cx = (i: number) => PAD + i * NODE_SPACING;

  return (
    <div className="overflow-x-auto" aria-hidden="true">
      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        width={SVG_W}
        height={SVG_H}
        style={{ display: 'block', minWidth: '100%' }}
      >
        {/* Background track */}
        <line
          x1={cx(0)}
          y1={CY}
          x2={cx(N - 1)}
          y2={CY}
          stroke="var(--color-border)"
          strokeWidth={2}
        />

        {/* Animated track — draws L→R */}
        <motion.path
          d={`M ${cx(0)} ${CY} H ${cx(N - 1)}`}
          stroke="var(--color-accent)"
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={
            reduced ? { duration: 0 } : { duration: LINE_DURATION, ease: 'easeOut' }
          }
        />

        {/* Nodes */}
        {nodes.map((node, i) => {
          const x = cx(i);
          const r = node.isReady ? R_LAST : R;
          const delay = reduced ? 0 : (i / Math.max(1, N - 1)) * LINE_DURATION;
          // Truncate label to fit below node
          const rawLabel = node.isReady ? 'Exam Ready' : node.title;
          const label = rawLabel.length > 12 ? rawLabel.slice(0, 11) + '…' : rawLabel;

          return (
            <React.Fragment key={node.id}>
              <motion.circle
                cx={x}
                cy={CY}
                r={r}
                fill="var(--color-bg)"
                stroke={node.isReady ? 'var(--gauge-good)' : 'var(--color-accent)'}
                strokeWidth={2}
                initial={reduced ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { delay, type: 'spring', stiffness: 300, damping: 20 }
                }
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              />

              {/* Glyph inside circle */}
              <motion.text
                x={x}
                y={CY + 4}
                textAnchor="middle"
                fontSize={node.isReady ? 14 : 10}
                fontWeight="700"
                fill={node.isReady ? 'var(--gauge-good)' : 'var(--color-accent)'}
                fontFamily="var(--font-mono, monospace)"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={reduced ? { duration: 0 } : { delay: delay + 0.1, duration: 0.2 }}
              >
                {node.isReady ? '★' : i + 1}
              </motion.text>

              {/* Label below */}
              <motion.text
                x={x}
                y={LABEL_Y}
                textAnchor="middle"
                fontSize={9}
                fill="var(--color-text-secondary)"
                fontFamily="var(--font-inter, sans-serif)"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={reduced ? { duration: 0 } : { delay: delay + 0.15, duration: 0.2 }}
              >
                {label}
              </motion.text>
            </React.Fragment>
          );
        })}
      </svg>
    </div>
  );
}
