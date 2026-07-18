'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import {
  DialogDescription,
  DialogTitle,
  Sheet,
  SheetContent,
  SheetTrigger,
  Skeleton,
} from '@/components/ui';

/**
 * The sheet BODY (panel chrome + the 1,100-line TutorChat and its KaTeX/markdown
 * dependencies) is code-split out of every route that mounts a trigger: the chunk
 * is fetched on first open (or pre-warmed on trigger hover/focus), not on page
 * load. Only the trigger + the lightweight Sheet primitives stay in the bundle.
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
 * SheetContent chrome (so the slide-over opens instantly on tap) with the design
 * system's Skeleton shimmer standing in for the chat until TutorChat mounts.
 */
function TutorSheetLoading() {
  return (
    <SheetContent
      side="right"
      className="flex h-full w-[92%] max-w-md flex-col gap-4 bg-surface-1 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-col gap-1 pr-8">
        <span className="font-mono text-eyebrow uppercase tracking-eyebrow text-accent">
          Your Instructor
        </span>
        <DialogTitle>Ask the Chief</DialogTitle>
      </div>
      <DialogDescription className="sr-only">Loading your instructor.</DialogDescription>
      <div className="flex flex-1 flex-col gap-3" aria-busy="true">
        <Skeleton className="h-16 w-4/5 rounded-xl" />
        <Skeleton className="h-10 w-3/5 rounded-xl" />
        <Skeleton className="mt-auto h-11 w-full rounded-md" />
      </div>
    </SheetContent>
  );
}

import type { TutorContext } from '../context';

/** Re-exported so call sites (lesson-runner, practice feedback) can type the
 *  carry-in without reaching into module internals. */
export type { TutorContext, TutorMissedQuestionContext } from '../context';

/**
 * TutorSheet — a right-side slide-over that hosts the Chief grounded in a given
 * objective, so a stuck learner gets help WITHOUT leaving their lesson (they keep
 * their place; the lesson stays mounted behind the panel). The trigger is supplied
 * by the caller via asChild, so any "stuck moment" — a confusing chunk, a missed
 * check — can open it with one tap.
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

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setHasOpened(true);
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
