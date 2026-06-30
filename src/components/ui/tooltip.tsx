'use client';

import * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

/**
 * Tooltip — supplemental hints (jargon like MAWP/NPSH, gauge meaning). Thin Radix
 * Tooltip wrapper. Keyboard-focusable + aria-describedby wired by Radix. Tooltips
 * must never be the ONLY way to access essential info (also expose on tap).
 */
export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(function TooltipContent({ className, sideOffset = 6, ...props }, ref) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-w-xs rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm text-text shadow-panel',
          'data-[state=delayed-open]:animate-fade',
          className,
        )}
        {...props}
      >
        {props.children}
        <TooltipPrimitive.Arrow className="fill-surface-2" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
});
