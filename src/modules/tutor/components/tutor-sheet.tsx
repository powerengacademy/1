'use client';

import * as React from 'react';
import {
  DialogDescription,
  DialogTitle,
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui';
import { TutorChat } from './tutor-chat';

/**
 * TutorSheet — a right-side slide-over that hosts the Chief grounded in a given
 * objective, so a stuck learner gets help WITHOUT leaving their lesson (they keep
 * their place; the lesson stays mounted behind the panel). The trigger is supplied
 * by the caller via asChild, so any "stuck moment" — a confusing chunk, a missed
 * check — can open it with one tap.
 */
export function TutorSheet({
  topicId,
  topicTitle,
  children,
}: {
  topicId: string;
  topicTitle?: string | null;
  children: React.ReactNode;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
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
        <DialogDescription className="sr-only">
          Objective-grounded coaching{topicTitle ? ` on ${topicTitle}` : ''} — without leaving your
          lesson.
        </DialogDescription>
        <TutorChat initialTopicId={topicId} initialTopicTitle={topicTitle ?? null} embedded />
      </SheetContent>
    </Sheet>
  );
}
