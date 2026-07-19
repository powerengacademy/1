'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * Button — the single action primitive. Clean sans, sentence case, restrained.
 * `primary` is the one FORGE-orange action (use sparingly — one per screen): it
 * carries the signature forge glow (shadow-accent) AT REST so it reads as "the
 * one action that matters" on touch too, and lifts on hover. This rest glow is the
 * ISOLATION mechanism — the CTA wins by contrast + being the only glowing element,
 * so keep decorative forge OFF the chrome around a primary. `amber` is the
 * amber-fill marketing decision CTA. `ghost` is the quiet hairline secondary.
 * `danger`/`destructive` are the red action. Every size meets the 44px minimum
 * hit target (Fitts's Law). Explicit focus-visible ring (WCAG AA). `asChild`
 * renders a child (e.g. a Next <Link>) with button styling; motion is then
 * dropped so the child element controls its own DOM (press/hover still apply to
 * plain buttons). All color values flow from the design tokens.
 */
export const buttonVariants = cva(
  // Machined press: the button DEPRESSES (1px + 1.5% compression, 140ms CSS) —
  // machines depress, they never levitate. Zero-JS micro-interaction.
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn font-sans font-medium transition-[color,background-color,border-color,box-shadow,filter,transform] duration-fast ease-standard focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 active:translate-y-px active:scale-[0.985]',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-text-on-accent shadow-accent hover:bg-accent-hover hover:shadow-accent',
        amber:
          'bg-warning text-text-on-accent shadow-card hover:brightness-95',
        ghost:
          'border border-border bg-surface-1 text-text shadow-card hover:border-accent hover:text-accent',
        danger: 'bg-danger text-text-on-accent shadow-card hover:brightness-95',
        destructive: 'bg-danger text-text-on-accent shadow-card hover:brightness-95',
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
  // Press scale + hover lift, reduced-motion-safe (no transform when reduced).
  const motionProps: HTMLMotionProps<'button'> =
    reduced || isDisabled
      ? {}
      : { whileTap: { scale: 0.97 }, whileHover: { y: -2 } };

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
