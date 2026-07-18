'use client';

import * as React from 'react';
import { DialogDescription, DialogTitle, SheetContent } from '@/components/ui';
import type { TutorMissedQuestionContext } from '../context';
import { TutorChat } from './tutor-chat';

/**
 * TutorSheetBody — the heavy half of TutorSheet (the panel chrome + TutorChat and
 * its KaTeX/markdown dependencies). Loaded via next/dynamic in tutor-sheet.tsx so
 * none of this ships in the lesson/practice route bundles until the learner first
 * opens the panel. Keep TutorChat imported by module path exactly as before.
 */
export function TutorSheetBody({
  topicId,
  topicTitle,
  context = null,
}: {
  topicId: string;
  topicTitle?: string | null;
  /** Missed-question carry-in, forwarded verbatim to TutorChat. */
  context?: TutorMissedQuestionContext | null;
}) {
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
      <DialogDescription className="sr-only">
        Objective-grounded coaching{topicTitle ? ` on ${topicTitle}` : ''} — without leaving your
        lesson.
      </DialogDescription>
      <TutorChat
        initialTopicId={topicId}
        initialTopicTitle={topicTitle ?? null}
        context={context}
        embedded
      />
    </SheetContent>
  );
}

export default TutorSheetBody;
