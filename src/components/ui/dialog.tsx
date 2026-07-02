'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Dialog / Sheet — modal flows (confirmations, checkout) and the mobile bottom/side
 * Sheet variant (thumb-reachable per Fitts's, §3). Thin Radix Dialog wrapper styled
 * with our instrument-panel tokens. Radix provides focus trap, aria-modal, Esc,
 * scroll lock + return-focus; motion is gated by the global reduced-motion rule.
 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(function DialogOverlay({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
        'fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]',
        // Opacity-only: `animate-fade` carries a translateY that would shift a
        // full-bleed fixed overlay during the entrance.
        'data-[state=open]:animate-fade-plain',
        className,
      )}
      {...props}
    />
  );
});

export interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Centered modal (default) or an edge-anchored Sheet (mobile-friendly). */
  side?: 'center' | 'bottom' | 'left' | 'right';
  /** Hide the built-in close button (provide your own DialogClose). */
  hideClose?: boolean;
}

const sideClasses: Record<NonNullable<DialogContentProps['side']>, string> = {
  center:
    'left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border',
  bottom:
    'inset-x-0 bottom-0 w-full rounded-t-2xl border-t data-[state=open]:animate-slide-up motion-reduce:data-[state=open]:animate-fade',
  left: 'inset-y-0 left-0 h-full w-[88%] max-w-sm border-r',
  right: 'inset-y-0 right-0 h-full w-[88%] max-w-sm border-l',
};

export const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(function DialogContent({ className, children, side = 'center', hideClose = false, ...props }, ref) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed z-50 border-border bg-panel-metal p-6 shadow-raised focus-visible:outline-none',
          // Centered dialogs need the centering translate INSIDE the keyframe
          // (pop-center) — `animate-fade`'s transform overrode -translate-x/y-1/2
          // and popped the panel in off-center, snapping back after 420ms.
          side === 'center' &&
            'data-[state=open]:animate-pop-center motion-reduce:data-[state=open]:animate-fade-plain',
          (side === 'left' || side === 'right') && 'data-[state=open]:animate-fade-plain',
          sideClasses[side],
          className,
        )}
        {...props}
      >
        {side === 'bottom' && (
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1.5 w-10 rounded-pill bg-border-strong"
          />
        )}
        {children}
        {!hideClose && (
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-sm text-text-secondary transition-colors duration-fast hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <X size={18} aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 flex flex-col gap-1.5 pr-6', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(function DialogTitle({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Title
      ref={ref}
      className={cn('font-saira text-h3 font-bold text-text', className)}
      {...props}
    />
  );
});

export const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(function DialogDescription({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Description
      ref={ref}
      className={cn('text-body text-text-secondary', className)}
      {...props}
    />
  );
});

/**
 * Sheet — a Dialog preset that slides from an edge (bottom on mobile is the
 * thumb-zone default). Re-exports the same Radix root/trigger; only the content
 * differs (defaults to side="bottom").
 */
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(function SheetContent({ side = 'bottom', ...props }, ref) {
  return <DialogContent ref={ref} side={side} {...props} />;
});
