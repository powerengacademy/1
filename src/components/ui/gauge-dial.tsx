'use client';

import * as React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { clampMastery, masteryTone, type MasteryTone } from '@/contracts';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { useCountUp } from '@/lib/motion/use-count-up';

/**
 * GaugeDial: the brand-signature pressure-gauge mastery dial. Hi-Vis (BRAND_V3):
 * iron face, white ticks, hi-vis yellow needle, red redline at the pass line. The
 * needle and
 * fill arc SWEEP to value on a spring (slight ~3% overshoot then settle) and the
 * mono numeral COUNTS UP in sync — an instrument coming alive. role="meter" with
 * full aria values (WCAG 2.1 AA); the numeric readout is always rendered (never
 * color alone). Reduced-motion → static final state, no animation.
 */
export interface GaugeDialProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Mastery score, 0-100. */
  value: number;
  /** Pixel width of the dial. Height is derived (size * 0.62 + 14). */
  size?: number;
  /** Accessible label, e.g. "Thermodynamics". Rendered into aria-valuetext. */
  label?: string;
  /** Show the centered numeric readout (default true). */
  showValue?: boolean;
  /** Animate needle/fill on value change (default true; ignored under reduced motion). */
  animate?: boolean;
  /**
   * Optional threshold (0-100) at which to draw a static "PASS" tick mark and
   * label on the arc — visualises the goal pass line. Never animated.
   */
  summitValue?: number;
  /**
   * Unit phrase appended to the aria-valuetext readout (default 'percent mastery').
   * e.g. pass 'percent score' on the exam-results dial so screen readers announce
   * "Exam score: 72 percent score" instead of "...percent mastery".
   */
  valueUnit?: string;
  /**
   * Instrument zone semantics (FORGE — the #1 coherence contract). Only affects the
   * PASS-line label + the below-line arc colour + the summit mark:
   * - 'readiness' (default): below-line AMBER (calmly climbing), redline TICK @summit
   *   labelled "THE LINE" (a product heuristic, never a promised score), green summit @100.
   * - 'score': below-line alarm-RED on a genuine graded fail, tick labelled "PASS".
   * - 'plant-trip': red ceiling, tick labelled "TRIP", NO green summit.
   */
  zoneMode?: 'readiness' | 'score' | 'plant-trip';
  /**
   * The ONE live, sweeping hero dial per surface gets a heavier hi-vis hub ring.
   * Mini-gauges stay static (default).
   */
  live?: boolean;
}

// Iron-face instrument palette. Zone colours are the on-dark shades (each >= 3:1
// against the face for WCAG 1.4.11 graphical objects; see workbench/scratch/contrast.mjs).
const FACE_COLOR = 'var(--gauge-face)';
const TRACK_COLOR = 'var(--color-iron-700)';
const TICK_COLOR = 'var(--gauge-tick)';
const NEEDLE_COLOR = 'var(--gauge-needle)';
const NUM_COLOR = 'var(--gauge-tick)';
const REDLINE_COLOR = 'var(--gauge-redline)';
const FACE_TONE: Record<MasteryTone, string> = {
  good: 'var(--gauge-good-face)',
  mid: 'var(--gauge-mid-face)',
  low: 'var(--gauge-redline)',
  empty: 'var(--color-iron-700)',
};

export function GaugeDial({
  value,
  size = 92,
  label,
  showValue = true,
  animate = true,
  summitValue,
  valueUnit = 'percent mastery',
  zoneMode = 'readiness',
  live = false,
  className,
  ...rest
}: GaugeDialProps) {
  const reduced = useReducedMotionSafe();
  const animated = animate && !reduced;
  const pct = clampMastery(value);

  // Geometry — follows the prototype gauge().
  const w = size;
  const h = size * 0.62;
  const cx = w / 2;
  const cy = h - 6;
  const r = size * 0.4;
  // Stroke weights scale with the dial so larger gauges read bold + premium, not
  // hairline; capped so the hero dial doesn't get chunky.
  const arcW = Math.min(10, Math.max(3.5, size * 0.05));
  const needleW = Math.max(2, arcW * 0.5);

  const pt = (a: number): [number, number] => {
    const rad = (a * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
  };
  const [lx, ly] = pt(180);
  const [rx, ry] = pt(0);

  const tone = masteryTone(pct);
  // When a pass line is set (the readiness dial), colour binary against it: amber
  // while climbing 0 -> passLine, green from passLine -> 100 (#28). Other dials
  // (no summitValue, e.g. per-topic mastery) keep their per-band tone.
  // FORGE zoneMode colouring. readiness: below-line AMBER (calmly "climbing") so the
  // dial never cries wolf on a learner still on the way up — red is reserved for the
  // redline TICK. score: a genuine graded fail MAY flood alarm-RED (honest). The mark
  // for plant-trip is the ceiling, so below the trip it stays neutral-mid.
  const belowLineColor = zoneMode === 'score' ? FACE_TONE.low : FACE_TONE.mid;
  const col =
    summitValue !== undefined
      ? pct >= summitValue
        ? zoneMode === 'plant-trip'
          ? FACE_TONE.low // above the trip = in the danger band
          : FACE_TONE.good
        : belowLineColor
      : FACE_TONE[tone];
  // The numeral is always the light tick colour on the iron face (15:1); the arc
  // carries the tone and the needle is always hi-vis, so nothing relies on colour alone.
  const numCol = NUM_COLOR;

  // Spring-driven animated value (0-100). Slight overshoot via low damping.
  const target = useMotionValue(animated ? 0 : pct);
  const spring = useSpring(target, { stiffness: 120, damping: 16, restDelta: 0.1 });
  React.useEffect(() => {
    if (animated) target.set(pct);
    else target.set(pct);
  }, [pct, animated, target]);

  // Arc fill (dashoffset 100→100-pct) and the needle TIP both derive from the
  // spring. The needle is drawn as a line from the hub (cx,cy) to a tip computed
  // ON the arc — NO rotation transform, so it can never detach from the hub. (The
  // old motion.g `rotate` let framer-motion override transform-origin and swing the
  // needle around its own midpoint — that was the "line floating in the middle".)
  const dashOffset = useTransform(spring, (v) => 100 - clampMastery(v));
  const needleRad = (v: number) => ((180 - (clampMastery(v) / 100) * 180) * Math.PI) / 180;
  const needleLen = r * 0.82;
  // MACHINED NEEDLE (founder: the dial "looks like a draft") — a tapered blade
  // with a counterweight tail, not a bare line. Drawn as a polygon whose four
  // points all derive from the hub + sweep angle, so it can never detach.
  const needlePoints = (v: number): string => {
    const rad = needleRad(v);
    const halfW = Math.max(1.6, needleW * 0.7);
    const tailLen = needleLen * 0.16;
    const tipX = cx + needleLen * Math.cos(rad);
    const tipY = cy - needleLen * Math.sin(rad);
    const b1x = cx + halfW * Math.cos(rad + Math.PI / 2);
    const b1y = cy - halfW * Math.sin(rad + Math.PI / 2);
    const b2x = cx + halfW * Math.cos(rad - Math.PI / 2);
    const b2y = cy - halfW * Math.sin(rad - Math.PI / 2);
    const tailX = cx - tailLen * Math.cos(rad);
    const tailY = cy + tailLen * Math.sin(rad);
    return `${tipX.toFixed(2)},${tipY.toFixed(2)} ${b1x.toFixed(2)},${b1y.toFixed(2)} ${tailX.toFixed(2)},${tailY.toFixed(2)} ${b2x.toFixed(2)},${b2y.toFixed(2)}`;
  };
  const animatedNeedlePoints = useTransform(spring, (v) => needlePoints(v));

  // Count-up the readout in sync (reduced-motion → jumps to final).
  const display = useCountUp(animated ? pct : pct, 600);

  // Instrument detail scales with the dial: mini-gauges stay sparse (5 major
  // ticks), large dials (>=140px — the hero + surface heroes) get the full
  // graduated scale that makes a real instrument read as machined.
  const detailed = size >= 140;

  // Major ticks (0/25/50/75/100).
  const ticks = Array.from({ length: 5 }, (_, i) => {
    const ta = 180 - i * 45;
    const tr = (ta * Math.PI) / 180;
    const ri = r + 4;
    const ro = r + (i % 2 === 0 ? 9 : 6);
    return (
      <line
        key={i}
        x1={(cx + ri * Math.cos(tr)).toFixed(1)}
        y1={(cy - ri * Math.sin(tr)).toFixed(1)}
        x2={(cx + ro * Math.cos(tr)).toFixed(1)}
        y2={(cy - ro * Math.sin(tr)).toFixed(1)}
        stroke={TICK_COLOR}
        strokeWidth={i % 2 === 0 ? 1.5 : 1}
        strokeLinecap="round"
      />
    );
  });

  // Minor graduations every 5% (detailed dials only) — short, fine, quiet.
  const minorTicks = detailed
    ? Array.from({ length: 21 }, (_, i) => i * 5)
        .filter((v) => v % 25 !== 0)
        .map((v) => {
          const ta = 180 - (v / 100) * 180;
          const tr = (ta * Math.PI) / 180;
          const ri = r + 4;
          const ro = r + 6.5;
          return (
            <line
              key={`m${v}`}
              x1={(cx + ri * Math.cos(tr)).toFixed(1)}
              y1={(cy - ri * Math.sin(tr)).toFixed(1)}
              x2={(cx + ro * Math.cos(tr)).toFixed(1)}
              y2={(cy - ro * Math.sin(tr)).toFixed(1)}
              stroke={TICK_COLOR}
              strokeWidth={0.75}
              opacity={0.7}
            />
          );
        })
    : null;

  const semicircle = `M ${lx.toFixed(1)} ${ly.toFixed(1)} A ${r} ${r} 0 0 1 ${rx.toFixed(1)} ${ry.toFixed(1)}`;
  const valuetext = label
    ? `${label}: ${Math.round(pct)} ${valueUnit}`
    : `${Math.round(pct)} ${valueUnit}`;

  // SVG canvas: 14px top headroom for a label above the arc; marker gauges (a pass
  // line is set) get extra BOTTOM room so the "READY"/"PASS" labels near the arc
  // ends never clip the viewBox edge.
  const hasMarkers = summitValue !== undefined;
  const topPad = 14;
  const botPad = hasMarkers ? size * 0.22 : 14;
  const sidePad = hasMarkers ? size * 0.12 : 0; // room so the centred END labels (READY) don't clip
  const svgH = h + topPad + botPad;
  const svgW = w + sidePad * 2;

  /**
   * One reference mark on the arc (a tick + a label), placed by region so the label
   * never clips: mid-arc → radially outside/above; near an end → tucked below it.
   */
  const renderMarker = (v: number, text: string, color: string, textColor: string = color) => {
    const mv = Math.max(0, Math.min(100, v));
    const a = ((180 - (mv / 100) * 180) * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const tx1 = cx + (r - 3) * cos;
    const ty1 = cy - (r - 3) * sin;
    const tx2 = cx + (r + 6) * cos;
    const ty2 = cy - (r + 6) * sin;
    let lx2: number;
    let ly2: number;
    let anchor: 'start' | 'middle' | 'end';
    let baseline: 'auto' | 'hanging';
    if (mv >= 88 || mv <= 12) {
      // End marks (READY at 100 / a 0 mark): CENTRE the label under the arc's end
      // point so it lines up with where the gauge ends (sidePad gives it room).
      lx2 = cx + r * cos;
      ly2 = cy + size * 0.13;
      anchor = 'middle';
      baseline = 'hanging';
    } else {
      lx2 = cx + (r + 15) * cos;
      ly2 = cy - (r + 15) * sin;
      anchor = 'middle';
      baseline = sin > 0 ? 'auto' : 'hanging';
    }
    return (
      <g key={text} aria-label={`${text} mark at ${mv} percent`}>
        <line
          x1={tx1.toFixed(2)}
          y1={ty1.toFixed(2)}
          x2={tx2.toFixed(2)}
          y2={ty2.toFixed(2)}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <text
          x={lx2.toFixed(2)}
          y={ly2.toFixed(2)}
          fill={textColor}
          fontSize={size * 0.092}
          fontFamily="var(--font-mono)"
          fontWeight={700}
          textAnchor={anchor}
          dominantBaseline={baseline}
        >
          {text}
        </text>
      </g>
    );
  };

  return (
    <div
      role="meter"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={valuetext}
      aria-label={label}
      className={cn('mx-auto block w-full', className)}
      style={{ maxWidth: svgW }}
      {...rest}
    >
      {/* Top headroom for the upper label; marker gauges add bottom room (svgH) so
          the PASS/READY end-labels don't clip. Width unchanged → no horizontal rescale. */}
      <svg
        width={svgW}
        height={svgH}
        viewBox={`${-sidePad} ${-topPad} ${svgW} ${svgH}`}
        className="block h-auto w-full"
        aria-hidden="true"
      >
        {/* Iron instrument face: a flat plate behind the whole dial (<= 8px radius). */}
        <rect
          x={-sidePad}
          y={-topPad}
          width={svgW}
          height={svgH}
          rx={Math.min(8, size * 0.06)}
          fill={FACE_COLOR}
        />
        {minorTicks}
        {ticks}
        {/* Inner face ring (detailed dials) — the recessed-face depth cue of a
            cased instrument. */}
        {detailed && (
          <path
            d={`M ${(cx - (r - arcW / 2 - 4)).toFixed(1)} ${cy.toFixed(1)} A ${(r - arcW / 2 - 4).toFixed(1)} ${(r - arcW / 2 - 4).toFixed(1)} 0 0 1 ${(cx + (r - arcW / 2 - 4)).toFixed(1)} ${cy.toFixed(1)}`}
            stroke={TICK_COLOR}
            strokeWidth={1}
            opacity={0.45}
            fill="none"
          />
        )}
        {/* Butt caps, not round: round end-caps overshoot the 0/100 posts and read
            soft/blobby — square ends read machined. */}
        <path d={semicircle} stroke={TRACK_COLOR} strokeWidth={arcW} strokeLinecap="butt" fill="none" />
        {pct > 0 &&
          (animated ? (
            <motion.path
              d={semicircle}
              pathLength={100}
              stroke={col}
              strokeWidth={arcW}
              strokeLinecap="butt"
              fill="none"
              strokeDasharray={100}
              style={{ strokeDashoffset: dashOffset }}
            />
          ) : (
            // Plain <path> for the static / continuously-driven case: a motion.path's
            // pathLength handling swallows a plain strokeDashoffset, freezing the fill
            // while the needle moves. A native attribute always tracks pct.
            <path
              d={semicircle}
              pathLength={100}
              stroke={col}
              strokeWidth={arcW}
              strokeLinecap="butt"
              fill="none"
              strokeDasharray={100}
              strokeDashoffset={100 - pct}
            />
          ))}
        {/* Needle: a tapered blade + counterweight tail, every point derived from
            the hub + sweep angle (no transform/transform-origin, so it can never
            detach or float off-centre). */}
        {animated ? (
          <motion.polygon points={animatedNeedlePoints} fill={NEEDLE_COLOR} stroke="none" />
        ) : (
          <polygon points={needlePoints(pct)} fill={NEEDLE_COLOR} stroke="none" />
        )}
        <circle
          cx={cx}
          cy={cy}
          r={Math.max(3, arcW * 0.55)}
          fill={FACE_COLOR}
          stroke={NEEDLE_COLOR}
          strokeWidth={live ? 2 : 1.5}
        />
        {/* Hub screw: the small machined centre-pin detail. */}
        <circle cx={cx} cy={cy} r={Math.max(1.2, arcW * 0.18)} fill={NEEDLE_COLOR} />
        {showValue && (
          <>
            {/* Opaque plate behind the numeral: the numeral sits directly above the
                hub on the SAME vertical the needle sweeps through for every
                mid-range value (~30-70), so the needle's thin line poked out
                above/below the digits' glyph gaps and read as "running through
                the number". The plate gives the readout a solid dial face the
                needle visually stops at, instead of relying on glyph ink alone. */}
            <ellipse
              cx={cx}
              cy={cy - r * 0.3 - size * 0.04}
              rx={size * 0.17}
              ry={size * 0.13}
              fill={FACE_COLOR}
            />
            <text
              x={cx}
              y={(cy - r * 0.3).toFixed(1)}
              fill={numCol}
              fontSize={size * 0.18}
              fontFamily="var(--font-mono)"
              fontWeight={700}
              textAnchor="middle"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {animated ? display : Math.round(pct)}
            </text>
          </>
        )}
        {/* PASS at the SOPEEC pass line (65) and READY at full exam-readiness (100):
            65 only means you'd CLEAR the exam — real readiness is 100, never 65. */}
        {summitValue !== undefined && (
          <>
            {renderMarker(
              summitValue,
              zoneMode === 'plant-trip' ? 'TRIP' : zoneMode === 'score' ? 'PASS' : 'THE LINE',
              REDLINE_COLOR,
            )}
            {zoneMode !== 'plant-trip' && renderMarker(100, 'READY', FACE_TONE.good)}
          </>
        )}
      </svg>
    </div>
  );
}
