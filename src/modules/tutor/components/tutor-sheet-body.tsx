'use client';

import * as React from 'react';
import type { TutorContext } from '../context';
import { ChiefOverlayContent } from './chief-overlay';
import { TutorChat } from './tutor-chat';

/**
 * TutorSheetBody — the heavy half of TutorSheet (the overlay chrome's content:
 * TutorChat and its KaTeX/markdown dependencies). Loaded via next/dynamic in
 * tutor-sheet.tsx so none of this ships in the lesson/practice route bundles
 * until the learner first opens the panel. Keep TutorChat imported by module
 * path exactly as before.
 *
 * The header subtitle names WHY the Chief popped over — the beat being
 * re-taught, the missed check, or the pinned objective — so the floating panel
 * stays anchored to the lesson moment behind it.
 */
export function TutorSheetBody({
  topicId,
  topicTitle,
  context = null,
}: {
  topicId: string;
  topicTitle?: string | null;
  /** Lesson carry-in (missed question or confused beat), forwarded to TutorChat. */
  context?: TutorContext | null;
}) {
  const subtitle =
    context?.kind === 'confused-beat'
      ? context.beatHeading
        ? `Re-teaching · ${context.beatHeading}`
        : 'Re-teaching this part'
      : context?.kind === 'missed-question'
        ? 'Working the one you missed'
        : (topicTitle ?? null);

  return (
    <ChiefOverlayContent
      subtitle={subtitle}
      description={`Objective-grounded coaching${
        topicTitle ? ` on ${topicTitle}` : ''
      } — the lesson stays visible and scrollable behind this panel.`}
    >
      <TutorChat
        initialTopicId={topicId}
        initialTopicTitle={topicTitle ?? null}
        context={context}
        embedded
      />
    </ChiefOverlayContent>
  );
}

export default TutorSheetBody;
