'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Input / Field — labelled text input. Label is programmatically associated
 * (the prototype's labels were not), errors are wired via aria-describedby +
 * aria-invalid, and focus shows a ring (not just a border-color change).
 */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, hint, error, id, ...props },
  ref,
) {
  const reactId = React.useId();
  const inputId = id ?? reactId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="font-sans text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={cn(hintId, errorId) || undefined}
        className={cn(
          'h-12 rounded-btn border bg-surface-1 px-3.5 text-body text-text placeholder:text-text-muted',
          // Locked fields must READ as locked (the base white bg + near-black text
          // otherwise look fully editable on disabled/readonly inputs).
          'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-surface-2 read-only:bg-surface-2',
          'transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
          // border-strong (not the plain hairline): a plain 1px hairline against the
          // near-white FACE fill read as barely-there, easy to miss as a fillable field.
          error ? 'border-danger' : 'border-border-strong focus:border-accent',
          className,
        )}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-[14px] text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
