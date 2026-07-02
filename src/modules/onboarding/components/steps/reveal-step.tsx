'use client';

import * as React from 'react';
import { motion, useInView } from 'framer-motion';
import { Button, Callout, GaugeDial } from '@/components/ui';
import { cn } from '@/lib/utils';
import { trackEvent } from '@/lib/analytics/track-event';
import { captureRevealEmail } from '../../actions';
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
      {/* THE PERSONALIZATION PAYOFF — the learner's own first reading, rendered
          from their real diagnostic answers (readiness + strongest + first
          focus). This is the moment the funnel's promise lands: six steps of
          investment pay off with THEIR needle on THE instrument, right before
          the price ask. The path below stays identical for everyone (Fix 6) —
          the reading is personal; the route is the curriculum. */}
      {/* On the iron stage a bg-iron box has invisible edges — re-seated as the
          raised iron instrument panel (ControlBand's action-box language). Every
          child inside is untouched. */}
      {(data.strong.length > 0 || data.weak.length > 0) && (
        <section
          aria-label="Your first reading"
          className="overflow-hidden rounded-2xl border border-on-iron/15 bg-on-iron/5 p-5 text-on-iron sm:p-6"
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="shrink-0 rounded-xl bg-surface-1 px-4 pb-2 pt-3 text-text shadow-lg">
              <GaugeDial
                value={data.readiness}
                size={132}
                zoneMode="readiness"
                aria-label={`Baseline readiness ${data.readiness} of 100`}
              />
              <p className="mt-1 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary">
                Your baseline
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-on-iron-muted">
                Your first reading — calibrated from your answers
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-on-iron">
                Your needle starts at{' '}
                <span className="font-mono font-semibold text-accent-bright">{data.readiness}</span>
                {data.readiness > 0
                  ? ' — not zero. Your plan banks what you already know.'
                  : ". That's the honest read — and every session moves it."}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {data.strong[0] && (
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-success" />
                    <span className="w-24 shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted">
                      Strongest
                    </span>
                    <span className="min-w-0 flex-1 truncate text-body font-medium text-on-iron">
                      {data.strong[0].title}
                    </span>
                    <span className="font-mono text-[13px] text-on-iron-muted">
                      {Math.round(data.strong[0].mastery)}%
                    </span>
                  </div>
                )}
                {data.weak[0] && (
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-warning" />
                    <span className="w-24 shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-on-iron-muted">
                      First focus
                    </span>
                    <span className="min-w-0 flex-1 truncate text-body font-medium text-on-iron">
                      {data.weak[0].title}
                    </span>
                    <span className="font-mono text-[13px] text-on-iron-muted">
                      {Math.round(data.weak[0].mastery)}%
                    </span>
                  </div>
                )}
              </div>
              {data.weak[0] && (
                <p className="mt-3 text-[13px] leading-relaxed text-on-iron-muted">
                  Your drills weight toward {data.weak[0].title.toLowerCase()} from day one — the
                  fastest marks you can gain.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* The route to the ticket. Mobile-PRIMARY (rank 4): a vertical PathViz that
          scales to 100% width with full, legible labels (no side-scroll, no 9px
          truncation); the horizontal subway strip is reserved for sm+ where it fits. */}
      <div className="flex flex-col gap-3">
        <span className="font-mono text-label uppercase tracking-label text-on-iron-muted">
          Your route to the ticket
        </span>
        {/* The route renderers' CSS-var colors are paper-calibrated — they need
            the paper face. */}
        <div className="rounded-2xl bg-surface-1 p-4 shadow-lg sm:p-5">
          <div className="sm:hidden">
            <PathViz milestones={routeMilestones(chapters)} />
          </div>
          <div className="hidden sm:block">
            <HorizontalRoute chapters={chapters} reduced={reduced} />
          </div>
        </div>
        <p className="text-[14px] leading-normal text-on-iron-muted">
          {chapters.length} chapters &middot; {totalObjectives} objectives &middot; Your adaptive
          tutor at every step
        </p>
      </div>

      {/* Fix 3: Pace selection with corrected calculation — the whole block is
          ONE paper instrument panel (its tokens are paper-toned inside). */}
      <div className="flex flex-col gap-4 rounded-2xl bg-surface-1 p-5 shadow-lg sm:p-6">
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

      {/* Pre-account rescue: until this moment a mid-funnel abandon is a
          permanent anonymous loss. Quiet, secondary, and honest — submitting IS
          the consent to the described follow-up (express, purpose disclosed at
          the point of collection); nothing promises an instant email. */}
      <RevealEmailSave readiness={data.readiness} />
    </StepShell>
  );
}

/** Inline email-save affordance for the reveal (see comment at the call site). */
function RevealEmailSave({ readiness }: { readiness: number }) {
  const [email, setEmail] = React.useState('');
  const [status, setStatus] = React.useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  const [error, setError] = React.useState<string | null>(null);

  if (status === 'done') {
    return (
      <p
        role="status"
        className="rounded-xl border border-success-border bg-success-soft px-4 py-3 text-body text-success-text"
      >
        Saved — we&rsquo;ll follow up at <span className="font-semibold">{email}</span>. Your path
        stays right here in the meantime.
      </p>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('pending');
    setError(null);
    const fd = new FormData();
    fd.set('email', email);
    fd.set('consent', 'true');
    fd.set('stoppedAt', 'reveal');
    fd.set('readiness', String(Math.round(readiness)));
    fd.set('company', ''); // honeypot stays empty for humans
    try {
      const res = await captureRevealEmail({ ok: true }, fd);
      if (res.ok) {
        setStatus('done');
        trackEvent('funnel_email_captured');
      } else {
        setStatus('error');
        setError(('error' in res && res.error) || 'Could not save — please try again.');
      }
    } catch {
      setStatus('error');
      setError('Could not save — please try again.');
    }
  };

  return (
    // Quiet iron inset — the rescue must never compete with the one CTA.
    <form onSubmit={submit} className="rounded-xl border border-on-iron/15 bg-on-iron/5 p-4">
      <p className="text-body font-semibold text-on-iron">Not finishing tonight?</p>
      <p className="mt-1 text-[13px] leading-relaxed text-on-iron-muted">
        Leave your email and we&rsquo;ll follow up with your path and how to pick it back up. No
        spam — unsubscribe anytime.
      </p>
      <div className="mt-3 flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-label="Email address"
          className="h-11 min-w-0 flex-1 rounded-lg border border-on-iron/25 bg-bg px-3 text-body text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent"
        />
        <button
          type="submit"
          disabled={status === 'pending'}
          className="h-11 shrink-0 rounded-lg border border-on-iron/25 px-4 font-semibold text-on-iron transition-colors duration-fast hover:border-accent-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-iron disabled:opacity-60"
        >
          {status === 'pending' ? 'Saving…' : 'Save my path'}
        </button>
      </div>
      {error && (
        // Contrast owned by the soft plate — danger-text isn't AA on raw iron.
        <p role="alert" className="mt-2 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger-text">
          {error}
        </p>
      )}
    </form>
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
  // Hold the draw until the route is actually on screen (the first-reading
  // block above can push it below the fold) — the animation is the payoff,
  // so it must not play to an empty theater.
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const play = reduced || inView;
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
  const LABEL_Y = CY + R_LAST + 18; // first label-line baseline y
  const LABEL_LINE = 12; // second label-line offset
  const SVG_W = PAD * 2 + (N - 1) * NODE_SPACING;
  const SVG_H = LABEL_Y + LABEL_LINE + 8;
  const LINE_DURATION = 1.5;

  const cx = (i: number) => PAD + i * NODE_SPACING;

  return (
    <div ref={ref} className="overflow-x-auto" aria-hidden="true">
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
          animate={play ? { pathLength: 1 } : { pathLength: 0 }}
          transition={
            reduced ? { duration: 0 } : { duration: LINE_DURATION, ease: 'easeOut' }
          }
        />

        {/* Nodes */}
        {nodes.map((node, i) => {
          const x = cx(i);
          const r = node.isReady ? R_LAST : R;
          const delay = reduced ? 0 : (i / Math.max(1, N - 1)) * LINE_DURATION;
          // Wrap at a word boundary onto up to two lines — the old 11-char
          // slice ellipsized EVERY chapter mid-word ("Boiler Cons…" vs
          // "Boiler Oper…"), hiding the distinguishing tail (audit finding).
          const rawLabel = node.isReady ? 'Exam Ready' : node.title;
          const words = rawLabel.split(' ');
          const labelLines =
            rawLabel.length <= 13 || words.length === 1
              ? [rawLabel.length > 14 ? rawLabel.slice(0, 13) + '…' : rawLabel]
              : [
                  words.slice(0, Math.ceil(words.length / 2)).join(' '),
                  words.slice(Math.ceil(words.length / 2)).join(' '),
                ].map((l) => (l.length > 14 ? l.slice(0, 13) + '…' : l));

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
                animate={play ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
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
                animate={play ? { opacity: 1 } : { opacity: 0 }}
                transition={reduced ? { duration: 0 } : { delay: delay + 0.1, duration: 0.2 }}
              >
                {node.isReady ? '★' : i + 1}
              </motion.text>

              {/* Label below — up to two word-wrapped lines. */}
              <motion.text
                x={x}
                y={LABEL_Y}
                textAnchor="middle"
                fontSize={9}
                fill="var(--color-text-secondary)"
                fontFamily="var(--font-inter, sans-serif)"
                initial={reduced ? false : { opacity: 0 }}
                animate={play ? { opacity: 1 } : { opacity: 0 }}
                transition={reduced ? { duration: 0 } : { delay: delay + 0.15, duration: 0.2 }}
              >
                {labelLines.map((line, li) => (
                  <tspan key={li} x={x} dy={li === 0 ? 0 : LABEL_LINE}>
                    {line}
                  </tspan>
                ))}
              </motion.text>
            </React.Fragment>
          );
        })}
      </svg>
    </div>
  );
}
