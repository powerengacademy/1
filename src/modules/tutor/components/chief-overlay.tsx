'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { DialogDescription, DialogPortal } from '@/components/ui';
import { cn } from '@/lib/utils';

/**
 * ChiefOverlayContent — the Chief's floating panel ("the founder: the chief
 * should pop over as an OVERLAY over the lesson").
 *
 * This is a NON-modal Radix Dialog content: no scrim, no scroll lock, no focus
 * trap, no aria-modal. The lesson stays fully visible, scrollable and clickable
 * behind it — the exact beat the learner tapped "I don't understand this" on
 * remains in sight while the Chief re-teaches it. That is the whole point of
 * this surface; do not "upgrade" it back to a modal.
 *
 * Placement:
 *  - Phones: docked to the bottom edge at ~55% of the viewport, so the beat the
 *    learner was reading stays visible above the panel (thumb-zone composer).
 *  - sm+: a floating card pinned bottom-right, clear of the lesson column.
 *  - Both get an expand toggle for long conversations; collapsing restores the
 *    split view.
 *
 * Interaction contract (owned here, relied on by TutorSheet):
 *  - Clicking/scrolling/tabbing into the lesson NEVER dismisses the panel
 *    (`onInteractOutside` prevented) — dismissal is explicit: the X or Escape.
 *  - MUST render inside a `<Sheet modal={false}>` root (TutorSheet supplies it);
 *    the Radix Overlay is intentionally absent.
 *
 * Kept dependency-light on purpose: tutor-sheet.tsx imports this eagerly for
 * its loading skeleton, so nothing heavy (chat, KaTeX, markdown) may live here.
 */
export function ChiefOverlayContent({
  subtitle,
  description,
  children,
}: {
  /** One-line context under the title (beat heading / topic). Mono-eyebrow style. */
  subtitle?: string | null;
  /** Screen-reader description of what this panel is (sr-only). */
  description: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = React.useState(false);
  return (
    <DialogPortal>
      <DialogPrimitive.Content
        // A tap on the lesson is the learner USING the split view, not asking
        // to dismiss the Chief. Explicit close only (X / Escape).
        onInteractOutside={(event) => event.preventDefault()}
        className={cn(
          'fixed z-50 flex flex-col overflow-hidden border-border bg-surface-1 shadow-raised focus-visible:outline-none',
          // Expand/collapse resize eases; entrance animates per edge below.
          'transition-[width,height] duration-med ease-standard motion-reduce:transition-none',
          'data-[state=open]:animate-slide-up motion-reduce:data-[state=open]:animate-fade-plain',
          'sm:data-[state=open]:animate-fade sm:motion-reduce:data-[state=open]:animate-fade-plain',
          // Phones: bottom dock — the lesson keeps the top of the screen.
          'inset-x-0 bottom-0 rounded-t-2xl border-t',
          expanded ? 'h-[calc(100dvh-2.5rem)]' : 'h-[min(30rem,55dvh)]',
          // sm+: floating card, bottom-right, clear of the lesson column.
          'sm:inset-x-auto sm:bottom-5 sm:right-5 sm:rounded-2xl sm:border',
          expanded
            ? 'sm:h-[calc(100dvh-4rem)] sm:w-[min(34rem,calc(100vw-3rem))]'
            : 'sm:h-[min(37.5rem,calc(100dvh-6rem))] sm:w-[min(26rem,calc(100vw-3rem))]',
        )}
      >
        <header className="flex flex-none items-center gap-2.5 border-b border-border bg-surface-2 py-1.5 pl-3.5 pr-1.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 flex-none items-center justify-center rounded-md border border-accent-line bg-accent-soft font-serif text-[11px] font-bold text-accent-hover"
          >
            CH
          </span>
          <div className="min-w-0 flex-1">
            {/* Radix Title used directly (not the ui DialogTitle preset): the
                preset's text-h3 token can't be reliably down-sized via twMerge
                (custom named sizes read as color classes), and this compact
                header needs the ChiefBand's strip type, not a dialog heading. */}
            <DialogPrimitive.Title className="truncate font-serif text-[15px] font-semibold leading-tight text-text">
              Ask the Chief
            </DialogPrimitive.Title>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
              {subtitle || 'The lesson stays open behind me'}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={expanded}
            aria-label="Expand the panel"
            onClick={() => setExpanded((v) => !v)}
            className="grid h-11 w-11 flex-none place-items-center rounded-sm text-text-secondary transition-colors duration-fast hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-2"
          >
            {expanded ? (
              <Minimize2 size={16} aria-hidden="true" />
            ) : (
              <Maximize2 size={16} aria-hidden="true" />
            )}
          </button>
          <DialogPrimitive.Close
            aria-label="Close"
            className="grid h-11 w-11 flex-none place-items-center rounded-sm text-text-secondary transition-colors duration-fast hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-2"
          >
            <X size={18} aria-hidden="true" />
          </DialogPrimitive.Close>
        </header>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-3.5 sm:pb-3.5">
          {children}
        </div>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}
