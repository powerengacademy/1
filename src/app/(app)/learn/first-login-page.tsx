'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge, Button, Card, Eyebrow } from '@/components/ui';
import { ReadinessRing } from '@/components/learning/readiness-ring';
import { CourseMap } from '@/modules/learning/components/course-map';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import type { LearningPath } from '@/modules/learning';

interface FirstLoginPageProps {
  firstName: string | null;
  classLabel: string;
  summitLabel: string;
  readinessScore: number;
  readinessReady: boolean;
  objectiveCount: number;
  unitCount: number;
  firstObjectiveTitle: string | null;
  firstObjectiveHref: string | null;
  chapterTitle: string | null;
  estMinutes: number;
  sections: LearningPath['sections'];
  solidCount: number;
  /** Objectives at/above the 65 pass line (the ring's "holes closed" legend). */
  aboveLineCount: number;
  gateIncludesDraft: boolean;
}

/**
 * FirstLoginPage — the achievability moment (COMPLETE_EXPERIENCE_SPEC Part 1).
 *
 * Three zones on mobile:
 *   A — hero: welcome + ReadinessRing (180px) + climb framing line
 *   B — sticky-bottom: "Start here" card + "Begin your first lesson →"
 *   C — course map (CLIMB view, scrolls under Zone B)
 *
 * On desktop (≥1024px): two-column — left rail (sticky, 38%) holds the ring +
 * start card + button; right column (62%) holds the MAP view CourseMap.
 *
 * Psychology: unit-bias finiteness, goal-gradient (ring → pass line), Hick's Law
 * (one action), Fitts's Law (bottom-anchored full-width CTA), climb-not-cliff
 * framing for the low baseline. (See spec 1.6.)
 */
export function FirstLoginPage({
  firstName,
  classLabel,
  summitLabel,
  readinessScore,
  readinessReady,
  objectiveCount,
  unitCount,
  firstObjectiveTitle,
  firstObjectiveHref,
  chapterTitle,
  estMinutes,
  sections,
  solidCount,
  aboveLineCount,
  gateIncludesDraft,
}: FirstLoginPageProps) {
  const reduced = useReducedMotionSafe();

  const welcomeName = firstName ? `Welcome, ${firstName}.` : 'Welcome.';
  const welcomeSub = `Here's your whole path to the ${classLabel} ticket — and the first step.`;

  const finiteCredentialLine =
    unitCount > 0
      ? `${objectiveCount} objectives, grouped into ${unitCount} chapters, stand between you and exam-ready. That's it — we take them one at a time.`
      : `${objectiveCount} objectives stand between you and exam-ready. That's it — we take them one at a time.`;

  return (
    <>
      {/* ─── Mobile layout (< lg) ─────────────────────────────────────────── */}
      <div className="flex flex-col lg:hidden">
        {/* Zone A — achievability hero */}
        <section className="pt-6 pb-4">
          <motion.div
            className="flex flex-col gap-4"
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {gateIncludesDraft && (
              <Badge tone="amber">
                Founder preview — serving draft content (not yet verified)
              </Badge>
            )}
            <div className="flex flex-col gap-1">
              <h1 className="font-serif text-display-1 font-semibold leading-tight text-text">
                {welcomeName}
              </h1>
              <p className="text-sub text-text-secondary">{welcomeSub}</p>
            </div>

            {/* ReadinessRing — centered, 180px, with summit tick at 65 */}
            <div className="flex justify-center py-4">
              <motion.div
                initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1, duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <ReadinessRing
                  score={readinessScore}
                  ready={readinessReady}
                  size={180}
                  showClimbLine
                  aboveLine={aboveLineCount}
                  totalObjectives={objectiveCount}
                />
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* Zone C — course map (scrollable, drawn while CTA is sticky). pb clears
            the floating CTA stack + the bottom nav so the last node stays tappable
            even when the Zone B objective title wraps to two lines. */}
        <section className="pb-[20rem]">
          <motion.div
            className="flex flex-col gap-3"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div>
              <h2 className="font-serif text-display-2 font-semibold text-text">
                Your path to {classLabel}
              </h2>
              <p className="mt-1 text-body text-text-secondary">{finiteCredentialLine}</p>
              <p className="mt-1 font-mono text-label uppercase tracking-label text-text-muted">
                {solidCount} / {objectiveCount} objectives solid
              </p>
            </div>
            {sections.length > 0 && (
              <CourseMap sections={sections} summitLabel={summitLabel} view="climb" />
            )}
          </motion.div>
        </section>

        {/* Zone B — sticky-bottom CTA */}
        {firstObjectiveHref && (
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-20 bg-bg px-5"
            // Clear the 56px global BottomNav (z-40) so the primary CTA is never
            // occluded/untappable on phones; plus the device safe area.
            style={{ paddingBottom: 'calc(3.5rem + max(env(safe-area-inset-bottom), 16px))' }}
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {/* Gradient mask above the CTA group */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-full h-16 bg-gradient-to-t from-bg to-transparent"
              aria-hidden="true"
            />

            <Card variant="feature" padding="lg" className="flex flex-col gap-3">
              <Eyebrow>Start here</Eyebrow>
              {firstObjectiveTitle && (
                <h2 className="font-serif text-card-h3 font-semibold text-text">
                  {firstObjectiveTitle}
                </h2>
              )}
              {(estMinutes > 0 || chapterTitle) && (
                <p className="font-mono text-label text-text-muted">
                  {estMinutes > 0 ? `~${estMinutes} min` : ''}
                  {chapterTitle ? ` · ${chapterTitle}` : ''}
                </p>
              )}
            </Card>

            <PulsingButton href={firstObjectiveHref} reduced={reduced} />
          </motion.div>
        )}
      </div>

      {/* ─── Desktop layout (≥ lg) ────────────────────────────────────────── */}
      <section className="hidden pb-16 pt-8 lg:block">
        {gateIncludesDraft && (
          <Badge tone="amber" className="mb-4">
            Founder preview — serving draft content (not yet verified)
          </Badge>
        )}
        <div className="flex gap-8 xl:gap-12">
          {/* Left rail — sticky instrument cluster. The wrapper stretches to the
              row height (flex default) so the sticky child has room to stick; the
              child caps at the viewport and scrolls internally if its content is
              tall, so the right (units) column always scrolls independently. */}
          <div className="w-[38%] shrink-0">
            <div className="sticky top-24 flex max-h-[calc(100dvh-7rem)] flex-col gap-6 overflow-y-auto pr-1">
              <div className="flex flex-col gap-2">
                <h1 className="font-serif text-display-2 font-semibold leading-tight text-text">
                  {welcomeName}
                </h1>
                <p className="text-sub text-text-secondary">{welcomeSub}</p>
              </div>

              <div className="flex justify-start">
                <ReadinessRing
                  score={readinessScore}
                  ready={readinessReady}
                  size={220}
                  showClimbLine
                  aboveLine={aboveLineCount}
                  totalObjectives={objectiveCount}
                />
              </div>

              {firstObjectiveHref && (
                <div className="flex flex-col gap-3">
                  <Card variant="feature" padding="lg" className="flex flex-col gap-2">
                    <Eyebrow>Start here</Eyebrow>
                    {firstObjectiveTitle && (
                      <h2 className="font-serif text-card-h3 font-semibold text-text">
                        {firstObjectiveTitle}
                      </h2>
                    )}
                    {(estMinutes > 0 || chapterTitle) && (
                      <p className="font-mono text-label text-text-muted">
                        {estMinutes > 0 ? `~${estMinutes} min` : ''}
                        {chapterTitle ? ` · ${chapterTitle}` : ''}
                      </p>
                    )}
                  </Card>
                  <Button asChild size="lg" className="w-full">
                    <Link href={firstObjectiveHref}>Begin your first lesson →</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Right column — MAP view */}
          <div className="min-w-0 flex-1">
            <div className="mb-4">
              <h2 className="font-serif text-display-2 font-semibold text-text">
                Your path to {classLabel}
              </h2>
              <p className="mt-1 text-body text-text-secondary">{finiteCredentialLine}</p>
              <p className="mt-1 font-mono text-label uppercase tracking-label text-text-muted">
                {solidCount} / {objectiveCount} objectives solid
              </p>
            </div>
            {sections.length > 0 && (
              <CourseMap sections={sections} summitLabel={summitLabel} view="map" />
            )}
          </div>
        </div>
      </section>
    </>
  );
}

/**
 * PulsingButton — the primary CTA that pulses ONCE on first paint (the single
 * invitation, not a repeating loop). Reduced-motion: static, no animation.
 */
function PulsingButton({ href, reduced }: { href: string; reduced: boolean }) {
  return (
    <motion.div
      initial={reduced ? false : { scale: 1 }}
      animate={reduced ? {} : { scale: [1, 1.03, 1] }}
      transition={{ delay: 0.7, duration: 0.42, ease: [0.2, 0.8, 0.2, 1] }}
      className="mt-2"
    >
      <Button asChild size="lg" className="w-full shadow-accent">
        <Link href={href}>Begin your first lesson →</Link>
      </Button>
    </motion.div>
  );
}
