import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ChatBubble, TypingIndicator } from '@/components/ui';

/**
 * ChatBubble contrast regression (Lane T known bug). The learner bubble used to
 * paint warm near-black text (text-text) on a DARK slate background
 * (bg-[#243240]) — dark-on-dark, failing WCAG AA. Both bubbles must now render
 * warm ink on a LIGHT warm-paper surface so body copy clears AA (>=4.5:1).
 */
describe('ChatBubble contrast (WCAG AA)', () => {
  it('learner bubble does NOT use the old dark-on-dark slate background', () => {
    render(<ChatBubble role="user">My answer is B</ChatBubble>);
    const bubble = screen.getByText('My answer is B');
    expect(bubble.className).not.toContain('#243240');
    expect(bubble.className).not.toContain('#2f4150');
  });

  it('learner bubble uses warm ink on a light paper surface', () => {
    render(<ChatBubble role="user">My answer is B</ChatBubble>);
    const bubble = screen.getByText('My answer is B');
    // text-text (warm near-black ink) on bg-surface-2 (paper-sunk) ~ 14:1.
    expect(bubble.className).toContain('text-text');
    expect(bubble.className).toContain('bg-surface-2');
  });

  it('instructor bubble uses warm ink on raised paper', () => {
    render(<ChatBubble role="assistant">Latent heat is…</ChatBubble>);
    const bubble = screen.getByText('Latent heat is…');
    expect(bubble.className).toContain('text-text');
    expect(bubble.className).toContain('bg-surface-1');
  });
});

describe('TypingIndicator', () => {
  it('announces the instructor-typing status to screen readers', () => {
    render(<TypingIndicator />);
    expect(screen.getByRole('status', { name: /instructor is typing/i })).toBeInTheDocument();
  });
});
