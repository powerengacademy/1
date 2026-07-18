'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Sheet, SheetTrigger, Skeleton } from '@/components/ui';
import { ChiefOverlayContent } from './chief-overlay';

/**
 * The overlay BODY (panel chrome + the 1,100-line TutorChat and its KaTeX/markdown
 * dependencies) is code-split out of every route that mounts a trigger: the chunk
 * is fetched on first open (or pre-warmed on trigger hover/focus), not on page
 * load. Only the trigger + the lightweight overlay chrome stay in the bundle.
 */
const TutorSheetBody = dynamic(
  () => import('./tutor-sheet-body').then((m) => m.TutorSheetBody),
  { ssr: false, loading: () => <TutorSheetLoading /> },
);

/** Pre-warm the body chunk before the tap lands (hover/focus intent). */
function preloadTutorSheetBody() {
  void import('./tutor-sheet-body');
}

/**
 * Loading state shown inside the panel while the body chunk fetches: the SAME
 * ChiefOverlayContent chrome (so the overlay pops over instantly on tap) with
 * the design system's Skeleton shimmer standing in until TutorChat mounts.
 */
function TutorSheetLoading() {
  return (
    <ChiefOverlayContent description="Loading your instructor.">
      <div className="flex flex-1 flex-col gap-3" aria-busy="true">
        <Skeleton className="h-16 w-4/5 rounded-xl" />
        <Skeleton className="h-10 w-3/5 rounded-xl" />
        <Skeleton className="mt-auto h-11 w-full rounded-md" />
      </div>
    </ChiefOverlayContent>
  );
}

import type { TutorContext } from '../context';

/** Re-exported so call sites (lesson-runner, practice feedback) can type the
 *  carry-in without reaching into module internals. */
export type { TutorContext, TutorMissedQuestionContext } from '../context';

/**
 * ONE CHIEF ON DECK — cross-instance coordination. A lesson screen can mount
 * several TutorSheet triggers at once (a teach beat's "I don't understand
 * this", the struggle callout's "Ask the Chief", a missed check's follow-up).
 * The old modal sheet made simultaneous opens impossible by trapping focus;
 * the non-modal overlay does not, so opening any Chief announces itself here
 * and every OTHER instance closes — two floating panels can never stack.
 */
const chiefOpenListeners = new Set<(who: object) => void>();
function announceChiefOpen(who: object) {
  for (const listener of chiefOpenListeners) listener(who);
}

/**
 * TutorSheet — the Chief POPS OVER the lesson as a floating, NON-modal overlay
 * (founder ask). The learner who taps "I don't understand this" on a beat keeps
 * that beat in sight: the lesson stays visible, scrollable and clickable behind
 * the panel (phones: bottom dock at ~55% height; sm+: a bottom-right card).
 * Dismissal is explicit — the X or Escape — never a stray tap on the lesson.
 * The trigger is supplied by the caller via asChild, so any "stuck moment" — a
 * confusing chunk, a missed check — can open it with one tap.
 *
 * (The name "Sheet" survives for call-site stability; the presentation is an
 * overlay, not a modal slide-over.)
 *
 * `context` (optional): the lesson carry-in — a missed question OR a confused
 * beat (the "I don't understand this" button). Forwarded through TutorSheetBody
 * -> TutorChat -> POST /api/tutor, where it is Zod-validated and rendered into
 * the first exchange's system prompt so the Chief opens on the miss / re-teaches
 * the stuck beat instead of greeting cold. Shape: modules/tutor/context.ts.
 */
export function TutorSheet({
  topicId,
  topicTitle,
  context = null,
  children,
}: {
  topicId: string;
  topicTitle?: string | null;
  /** The lesson carry-in (missed question or confused beat) — see TutorContext. */
  context?: TutorContext | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  // Once opened, keep the body rendered for the page's lifetime: Radix already
  // unmounts the closed panel internally, and re-opens skip the dynamic() gate.
  const [hasOpened, setHasOpened] = React.useState(false);

  // Identity token for the one-Chief-on-deck coordination above.
  const selfRef = React.useRef<object | null>(null);
  if (selfRef.current === null) selfRef.current = {};
  React.useEffect(() => {
    const self = selfRef.current!;
    const onAnyChiefOpen = (who: object) => {
      if (who !== self) setOpen(false);
    };
    chiefOpenListeners.add(onAnyChiefOpen);
    return () => {
      chiefOpenListeners.delete(onAnyChiefOpen);
    };
  }, []);

  return (
    <Sheet
      open={open}
      // NON-modal (the whole redesign): no scrim, no scroll lock, no focus
      // trap — the lesson behind the panel remains live. ChiefOverlayContent
      // owns the matching dismissal rules (outside interaction never closes).
      modal={false}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setHasOpened(true);
          announceChiefOpen(selfRef.current!);
        }
      }}
    >
      <SheetTrigger
        asChild
        onPointerEnter={preloadTutorSheetBody}
        onFocus={preloadTutorSheetBody}
        onTouchStart={preloadTutorSheetBody}
      >
        {children}
      </SheetTrigger>
      {hasOpened && <TutorSheetBody topicId={topicId} topicTitle={topicTitle} context={context} />}
    </Sheet>
  );
}
