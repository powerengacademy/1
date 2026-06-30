import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { OptionButton, OptionGroup } from '@/components/ui';

/**
 * Locks the WAI-ARIA radiogroup keyboard contract for OptionGroup:
 *   - roving tabindex (one option in the tab order),
 *   - Arrow/Home/End move focus and select (selection follows focus),
 *   - Space/Enter activate the focused option,
 *   - disabled options are skipped.
 *
 * The group is driven exactly as the app drives it: a controlled `selected` index
 * with each OptionButton's onClick updating it. (The OptionButton-level tests live
 * in option-button.test.tsx and are owned by another lane.)
 */
function ControlledGroup({
  count = 3,
  disabledIndices = [] as number[],
  initial = null as number | null,
}: {
  count?: number;
  disabledIndices?: number[];
  initial?: number | null;
}) {
  const [selected, setSelected] = React.useState<number | null>(initial);
  return (
    <OptionGroup label="Answer choices">
      {Array.from({ length: count }, (_, i) => (
        <OptionButton
          key={i}
          optionKey={String.fromCharCode(65 + i)}
          selected={selected === i}
          disabled={disabledIndices.includes(i)}
          onClick={() => setSelected(i)}
        >
          {`Option ${String.fromCharCode(65 + i)}`}
        </OptionButton>
      ))}
    </OptionGroup>
  );
}

const radios = () => screen.getAllByRole('radio');

describe('OptionGroup keyboard navigation (radiogroup)', () => {
  it('exposes a single tab stop (roving tabindex) when nothing is selected', () => {
    render(<ControlledGroup />);
    const [a, b, c] = radios();
    expect(a).toHaveAttribute('tabindex', '0');
    expect(b).toHaveAttribute('tabindex', '-1');
    expect(c).toHaveAttribute('tabindex', '-1');
  });

  it('makes the SELECTED option the single tab stop', () => {
    render(<ControlledGroup initial={1} />);
    const [a, b, c] = radios();
    expect(a).toHaveAttribute('tabindex', '-1');
    expect(b).toHaveAttribute('tabindex', '0');
    expect(c).toHaveAttribute('tabindex', '-1');
  });

  it('ArrowDown moves focus to the next option AND selects it', async () => {
    const user = userEvent.setup();
    render(<ControlledGroup />);
    const [a, b] = radios();
    a!.focus();
    await user.keyboard('{ArrowDown}');
    expect(b).toHaveFocus();
    expect(b).toHaveAttribute('aria-checked', 'true');
  });

  it('ArrowUp wraps from the first option to the last', async () => {
    const user = userEvent.setup();
    render(<ControlledGroup count={3} />);
    const [a, , c] = radios();
    a!.focus();
    await user.keyboard('{ArrowUp}');
    expect(c).toHaveFocus();
    expect(c).toHaveAttribute('aria-checked', 'true');
  });

  it('ArrowRight/ArrowLeft behave like Down/Up', async () => {
    const user = userEvent.setup();
    render(<ControlledGroup count={3} />);
    const [a, b] = radios();
    a!.focus();
    await user.keyboard('{ArrowRight}');
    expect(b).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(a).toHaveFocus();
    expect(a).toHaveAttribute('aria-checked', 'true');
  });

  it('Home and End jump to the first and last options', async () => {
    const user = userEvent.setup();
    render(<ControlledGroup count={4} />);
    const all = radios();
    all[1]!.focus();
    await user.keyboard('{End}');
    expect(all[all.length - 1]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(all[0]).toHaveFocus();
    expect(all[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('Space and Enter select the focused option', async () => {
    const user = userEvent.setup();
    render(<ControlledGroup />);
    const [, b] = radios();
    b!.focus();
    await user.keyboard(' ');
    expect(b).toHaveAttribute('aria-checked', 'true');

    const [, , c] = radios();
    c!.focus();
    await user.keyboard('{Enter}');
    expect(c).toHaveAttribute('aria-checked', 'true');
  });

  it('skips disabled options when arrowing', async () => {
    const user = userEvent.setup();
    // B is disabled, so ArrowDown from A should land on C.
    render(<ControlledGroup count={3} disabledIndices={[1]} />);
    const [a, b, c] = radios();
    a!.focus();
    await user.keyboard('{ArrowDown}');
    expect(c).toHaveFocus();
    expect(b).not.toHaveFocus();
  });

  it('Tab enters the group as a single stop (does not visit every option)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <ControlledGroup count={3} />
        <button type="button">after</button>
      </>,
    );
    screen.getByRole('button', { name: 'before' }).focus();
    await user.tab();
    expect(radios()[0]).toHaveFocus();
    await user.tab();
    // One Tab leaves the whole radiogroup — not the second radio.
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
  });
});
