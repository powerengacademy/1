'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * Button: the single action primitive. Sentence case, square-ish (5px), flat.
 * `primary` is the hi-vis yellow fill with ink text: the ONE "press this" colour
 * (one per screen, Hick's Law). It sits on a hard ink step (shadow-accent) so it
 * reads as a physical push-button without soft glow. `amber` is kept as an alias
 * of the hi-vis action for older call sites. `ghost` is the quiet ink-on-white
 * secondary with a blueprint hover. `danger`/`destructive` are the red action.
 * Every size meets the 44px minimum hit target (Fitts's Law). Focus is a 3px
 * blueprint ring offset from the ground (WCAG AA 1.4.11 against both the yellow
 * fill and light grounds). Measured contrast: ink on #FFC400 11.84:1, ink on hover
 * #F0B400 10.12:1, white on danger #C8202F 5.67:1 (hover #B01C2A 6.90:1),
 * blueprint focus ring vs ground 7.63:1 and vs yellow 5.26:1. Disabled hi-vis turns
 * flat grey (muted ink on #DADDE2, 4.6:1) instead of a half-opacity yellow that
 * read as olive on dark grounds.
 */
export const buttonVariants = cva(
  // Machined press: the button depresses 1px, never levitates.
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn font-sans font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-fast ease-standard focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 active:translate-y-px',
  {
    variants: {
      variant: {
        primary:
          'border border-text bg-hivis text-text shadow-accent hover:bg-hivis-hover active:shadow-none disabled:border-border-strong disabled:bg-surface-3 disabled:text-text-muted disabled:opacity-100 disabled:shadow-none',
        amber:
          'border border-text bg-hivis text-text shadow-accent hover:bg-hivis-hover active:shadow-none disabled:border-border-strong disabled:bg-surface-3 disabled:text-text-muted disabled:opacity-100 disabled:shadow-none',
        ghost:
          'border border-border-input bg-surface-1 text-text hover:border-accent hover:text-accent',
        danger: 'border border-danger bg-danger text-text-on-accent hover:bg-danger-text',
        destructive: 'border border-danger bg-danger text-text-on-accent hover:bg-danger-text',
      },
      size: {
        sm: 'h-11 px-4 text-sm',
        md: 'h-12 px-5 text-[15px]',
        lg: 'h-14 px-7 text-base',
      },
      fullWidth: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends Omit<
      React.ButtonHTMLAttributes<HTMLButtonElement>,
      'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'onAnimationEnd'
    >,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    fullWidth,
    asChild = false,
    loading = false,
    disabled,
    children,
    ...props
  },
  ref,
) {
  const reduced = useReducedMotionSafe();
  const classes = cn(buttonVariants({ variant, size, fullWidth }), className);

  // asChild renders the consumer's element (e.g. a Link) — no motion wrapper so
  // we don't fight its DOM; the CSS hover transitions still apply.
  if (asChild) {
    return (
      <Slot ref={ref} className={classes} aria-busy={loading || undefined} {...props}>
        {children}
      </Slot>
    );
  }

  const isDisabled = disabled || loading;
  // Press scale only (machines don't levitate), reduced-motion-safe (no transform when reduced).
  const motionProps: HTMLMotionProps<'button'> =
    reduced || isDisabled
      ? {}
      : { whileTap: { scale: 0.98 } };

  return (
    <motion.button
      ref={ref}
      className={classes}
      aria-busy={loading || undefined}
      disabled={isDisabled}
      {...motionProps}
      {...(props as HTMLMotionProps<'button'>)}
    >
      {loading && (
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </motion.button>
  );
});
