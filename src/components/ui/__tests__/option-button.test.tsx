import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { OptionButton } from '@/components/ui';

describe('OptionButton', () => {
  it('fires onClick when clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <OptionButton optionKey="A" onClick={onClick}>
        Heated above its boiling point
      </OptionButton>,
    );
    await user.click(screen.getByRole('radio', { name: /heated above its boiling point/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders a VISIBLE selected state, not just aria-checked (regression)', () => {
    render(
      <OptionButton optionKey="A" selected>
        Chosen answer
      </OptionButton>,
    );
    const btn = screen.getByRole('radio', { name: /chosen answer/i });
    expect(btn).toHaveAttribute('aria-checked', 'true');
    // The bug: selected only set aria-checked and gave no visual cue.
    expect(btn).toHaveAttribute('data-state', 'selected');
  });

  it('reveal state (correct/wrong) overrides the selected style', () => {
    render(
      <OptionButton optionKey="A" selected state="correct">
        The answer
      </OptionButton>,
    );
    expect(screen.getByRole('radio', { name: /the answer/i })).toHaveAttribute(
      'data-state',
      'correct',
    );
  });

  it('does not fire onClick when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <OptionButton optionKey="A" disabled onClick={onClick}>
        Disabled choice
      </OptionButton>,
    );
    await user
      .click(screen.getByRole('radio', { name: /disabled choice/i }))
      .catch(() => undefined);
    expect(onClick).not.toHaveBeenCalled();
  });
});
