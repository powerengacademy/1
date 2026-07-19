import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Chat primitives — ChatBubble (teacher left / learner right) + TypingIndicator
 * (three bobbing dots). Faithful to the prototype `.msg`/`.bubble`/`.typing`.
 * Presentational; the chat surface itself owns the aria-live log region. The
 * typing dots use animate-bob, neutralized under prefers-reduced-motion.
 */
export interface ChatBubbleProps extends React.HTMLAttributes<HTMLDivElement> {
  role: 'user' | 'assistant';
  /** Initials shown in the avatar tile (e.g. "PE" instructor, "YOU" learner). */
  avatarLabel?: string;
  children: React.ReactNode;
}

export function ChatBubble({ role, avatarLabel, className, children, ...props }: ChatBubbleProps) {
  const isUser = role === 'user';
  const fallbackLabel = isUser ? 'YOU' : 'PE';
  return (
    <div
      className={cn('flex gap-2.5', isUser ? 'flex-row-reverse' : 'flex-row', className)}
      {...props}
    >
      <div
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex h-[30px] w-[30px] flex-none items-center justify-center rounded-sm border font-saira text-xs font-bold',
          isUser
            ? 'border-border bg-surface-2 text-text-secondary'
            : 'border-accent-line bg-accent-soft text-accent-hover',
        )}
      >
        {avatarLabel ?? fallbackLabel}
      </div>
      <div
        className={cn(
          // Both bubbles pair warm-ink text on a light warm-paper surface so the
          // body copy clears WCAG AA (>=4.5:1). The learner bubble is the recessed
          // "sunk" paper with a brass hairline (instrument-panel input feel); the
          // instructor bubble is raised paper. Neither uses dark-on-dark.
          'max-w-full whitespace-pre-wrap break-words rounded-md border px-3.5 py-2.5 text-chat text-text',
          isUser
            ? 'rounded-tr-[4px] border-accent-line bg-surface-2'
            : 'rounded-tl-[4px] border-border bg-surface-1',
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * TypingIndicator — the tutor "thinking" affordance. Three dots bobbing in
 * sequence (animate-bob with staggered delays); a visually-hidden label keeps it
 * announced to screen readers.
 */
export function TypingIndicator({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="status"
      aria-label="Instructor is typing"
      className={cn('flex items-center gap-1.5 px-3.5 py-3', className)}
      {...props}
    >
      <span className="h-[7px] w-[7px] rounded-full bg-text-muted animate-bob" aria-hidden="true" />
      <span
        className="h-[7px] w-[7px] rounded-full bg-text-muted animate-bob [animation-delay:.18s]"
        aria-hidden="true"
      />
      <span
        className="h-[7px] w-[7px] rounded-full bg-text-muted animate-bob [animation-delay:.36s]"
        aria-hidden="true"
      />
    </div>
  );
}
