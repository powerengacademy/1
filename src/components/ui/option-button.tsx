'use client';

import * as React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * OptionButton — a quiz answer choice (the prototype `.opt-btn`): full-width,
 * left-aligned, with a mono key (A/B/C/D). State is conveyed by border/tint AND
 * the key color — never color alone. Carries radio semantics (role="radio" +
 * aria-checked) so a group reads as a radiogroup to assistive tech.
 *
 * Visual state precedence: an explicit reveal state (`correct`/`wrong`) always
 * wins; otherwise a `selected` choice gets the blueprint "chosen" treatment so a
 * click gives immediate feedback (previously `selected` only set aria-checked,
 * which made clicks look like they did nothing). `data-state` mirrors the
 * resolved visual for styling hooks and tests.
 */
export const optionButtonVariants = cva(
  'flex min-h-[54px] w-full items-center gap-3 rounded-md border px-4 py-3.5 text-left font-sans text-base leading-snug text-text transition-[color,background-color,border-color,box-shadow] duration-med ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-default',
  {
    variants: {
      state: {
        idle: 'border-border bg-surface-1 hover:enabled:border-accent hover:enabled:bg-accent-soft/40',
        selected: 'border-accent bg-accent-soft ring-1 ring-inset ring-accent',
        correct: 'border-success bg-success-soft',
        wrong: 'border-danger bg-danger-soft',
      },
    },
    defaultVariants: { state: 'idle' },
  },
);

type OptionVisualState = 'idle' | 'selected' | 'correct' | 'wrong';

const keyToneClass: Record<OptionVisualState, string> = {
  idle: 'text-text-muted',
  selected: 'text-accent',
  correct: 'text-success',
  wrong: 'text-danger',
};

export interface OptionButtonProps
  extends Omit<
      React.ButtonHTMLAttributes<HTMLButtonElement>,
      'children' | 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'onAnimationEnd'
    >,
    VariantProps<typeof optionButtonVariants> {
  /** The A/B/C/D key glyph shown in mono on the left. */
  optionKey: string;
  /** Whether this option is the selected/checked answer (radio semantics). */
  selected?: boolean;
  children: React.ReactNode;
}

export const OptionButton = React.forwardRef<HTMLButtonElement, OptionButtonProps>(
  function OptionButton(
    { className, state, optionKey, selected = false, disabled, children, ...props },
    ref,
  ) {
    const reduced = useReducedMotionSafe();
    // Reveal state wins; otherwise show the selected (chosen) treatment.
    const visual: OptionVisualState =
      state === 'correct' || state === 'wrong' ? state : selected ? 'selected' : 'idle';
    // Subtle press feedback (no snap), reduced-motion-safe + skipped when locked.
    const motionProps: HTMLMotionProps<'button'> =
      reduced || disabled ? {} : { whileTap: { scale: 0.99 } };
    return (
      <motion.button
        ref={ref}
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={disabled}
        data-state={visual}
        className={cn(optionButtonVariants({ state: visual }), className)}
        {...motionProps}
        {...(props as HTMLMotionProps<'button'>)}
      >
        <span className={cn('mt-px font-mono font-bold', keyToneClass[visual])} aria-hidden="true">
          {optionKey}
        </span>
        <span className="flex-1">{children}</span>
        {/* Shape, not tint alone (WCAG 1.4.1): a check/cross marks correctness so
            red-green colorblind learners aren't relying on the fill colour. */}
        {visual === 'correct' && <Check size={18} className="shrink-0 text-success" aria-hidden="true" />}
        {visual === 'wrong' && <X size={18} className="shrink-0 text-danger" aria-hidden="true" />}
      </motion.button>
    );
  },
);

/**
 * Wrapper that gives a set of OptionButtons proper radiogroup semantics AND the
 * keyboard behavior the WAI-ARIA radiogroup pattern requires:
 *
 *  - Roving tabindex: exactly ONE radio is in the tab order (the checked one, or
 *    the first enabled one if nothing is checked). Tab moves into/out of the whole
 *    group as a single stop, not through every option.
 *  - Arrow Up/Left → previous, Arrow Down/Right → next (wrapping), Home → first,
 *    End → last. Disabled options are skipped.
 *  - "Selection follows focus": arrowing to an option also selects it, so it works
 *    for keyboard users exactly like clicking. Space/Enter activate the focused
 *    option natively (it is a <button>), reusing each option's existing onClick.
 *
 * The existing visual/selected API is untouched — selection is still driven by the
 * OptionButton `selected` prop and each option's own onClick; this layer only
 * routes focus and synthesizes the activating click.
 */
export const OptionGroup = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { label?: string }
>(function OptionGroup({ className, label, onKeyDown, ...props }, ref) {
  const innerRef = React.useRef<HTMLDivElement | null>(null);
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      innerRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  /** All non-disabled radios in DOM order. */
  const enabledRadios = React.useCallback((): HTMLElement[] => {
    const root = innerRef.current;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>('[role="radio"]')).filter(
      (el) => el.getAttribute('aria-disabled') !== 'true' && !(el as HTMLButtonElement).disabled,
    );
  }, []);

  // Roving tabindex: keep one radio tabbable. Re-runs after each render so it
  // tracks selection changes (checked option becomes the single tab stop).
  React.useEffect(() => {
    const root = innerRef.current;
    if (!root) return;
    const radios = Array.from(root.querySelectorAll<HTMLElement>('[role="radio"]'));
    if (radios.length === 0) return;
    const checked = radios.find((el) => el.getAttribute('aria-checked') === 'true');
    const enabled = radios.filter(
      (el) => el.getAttribute('aria-disabled') !== 'true' && !(el as HTMLButtonElement).disabled,
    );
    const tabbable = checked ?? enabled[0] ?? radios[0];
    for (const el of radios) {
      el.tabIndex = el === tabbable ? 0 : -1;
    }
  });

  const focusAndSelect = (el: HTMLElement | undefined) => {
    if (!el) return;
    el.tabIndex = 0;
    el.focus();
    // Selection follows focus (WAI-ARIA radiogroup): activate via the option's
    // own click handler so the existing selected/visual API stays the source of truth.
    el.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;

    const radios = enabledRadios();
    if (radios.length === 0) return;

    const active = document.activeElement as HTMLElement | null;
    const currentIndex = active ? radios.indexOf(active) : -1;

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowRight': {
        e.preventDefault();
        const next = currentIndex < 0 ? 0 : (currentIndex + 1) % radios.length;
        focusAndSelect(radios[next]);
        break;
      }
      case 'ArrowUp':
      case 'ArrowLeft': {
        e.preventDefault();
        const prev =
          currentIndex < 0 ? radios.length - 1 : (currentIndex - 1 + radios.length) % radios.length;
        focusAndSelect(radios[prev]);
        break;
      }
      case 'Home': {
        e.preventDefault();
        focusAndSelect(radios[0]);
        break;
      }
      case 'End': {
        e.preventDefault();
        focusAndSelect(radios[radios.length - 1]);
        break;
      }
      default:
        break;
    }
  };

  return (
    <div
      ref={setRefs}
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn('flex flex-col gap-2.5', className)}
      {...props}
    />
  );
});
