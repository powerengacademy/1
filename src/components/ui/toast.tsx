'use client';

import { Toaster as SonnerToaster, type ToasterProps } from 'sonner';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';

/**
 * Toaster — transient feedback (errors, retries, success; §3 "immediate feedback").
 * A styled sonner Toaster matching the instrument-panel surface. Mount once in the
 * root layout; trigger with `toast(...)`. sonner renders to an aria-live region.
 * A distinct per-type icon (not border colour alone) conveys success/error/warning to
 * colour-blind users (WCAG 1.4.1 use-of-colour).
 */
export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      theme="light"
      position="top-center"
      icons={{
        success: <CheckCircle2 className="h-4 w-4 text-success-text" aria-hidden />,
        error: <XCircle className="h-4 w-4 text-danger" aria-hidden />,
        warning: <AlertTriangle className="h-4 w-4 text-warning-text" aria-hidden />,
        info: <Info className="h-4 w-4 text-text-secondary" aria-hidden />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'group rounded-md border border-border bg-surface-2 text-text shadow-panel font-sans',
          title: 'font-sans font-semibold text-text',
          description: 'text-text-secondary',
          actionButton: 'bg-accent text-text-on-accent font-sans uppercase tracking-btn',
          cancelButton: 'bg-surface-3 text-text-secondary',
          error: 'border-danger-border',
          success: 'border-success-border',
          warning: 'border-warning-border',
        },
      }}
      {...props}
    />
  );
}

export { toast } from 'sonner';
