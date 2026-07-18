import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { CODE_LOOKUP_DATA, type CodeLookupEntry } from '@/data/code-lookup-data';
import { SteamInterpolator } from '../steam-interpolator';

const STEAM_TABLES = CODE_LOOKUP_DATA.filter(
  (e): e is Extract<CodeLookupEntry, { kind: 'table' }> =>
    e.kind === 'table' && e.id.startsWith('steam-'),
);

describe('SteamInterpolator', () => {
  it('renders the calculator with its inputs and defaults', () => {
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    expect(screen.getByRole('heading', { name: /steam-table interpolator/i })).toBeInTheDocument();
    // Target input + calculate button present.
    expect(screen.getByLabelText(/target/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /calculate/i })).toBeInTheDocument();
    // No result before the learner computes anything.
    expect(screen.queryByText(/interpolated value/i)).not.toBeInTheDocument();
  });

  it('interpolates on Calculate and shows the worked steps (defaults: sat-by-pressure, hf)', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);

    await user.type(screen.getByLabelText(/target/i), '250');
    await user.click(screen.getByRole('button', { name: /calculate/i }));

    // Headline reading appears (hf at 250 kPa = 532.93).
    expect(screen.getByText(/interpolated value/i)).toBeInTheDocument();
    // The worked derivation renders as an ordered list of steps.
    const work = screen.getByText(/the work/i).closest('div')!;
    const steps = within(work).getAllByRole('listitem');
    expect(steps.length).toBe(4);
    // The final result value (532.93) appears in the headline AND the
    // substitution step — assert it's present at least once.
    expect(screen.getAllByText(/532\.93/).length).toBeGreaterThan(0);
  });

  it('computes on Enter (keyboard-friendly)', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    const input = screen.getByLabelText(/target/i);
    await user.type(input, '250{Enter}');
    expect(screen.getByText(/interpolated value/i)).toBeInTheDocument();
  });

  it('shows an honest out-of-range message and NO value when the target is past the table', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    await user.type(screen.getByLabelText(/target/i), '9000'); // above 2000 kPa
    await user.click(screen.getByRole('button', { name: /calculate/i }));
    expect(screen.getByText(/out of range/i)).toBeInTheDocument();
    expect(screen.getByText(/never extrapolate/i)).toBeInTheDocument();
    expect(screen.queryByText(/interpolated value/i)).not.toBeInTheDocument();
  });

  it('reports an exact-row hit as a straight read', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    await user.type(screen.getByLabelText(/target/i), '500'); // printed row
    await user.click(screen.getByRole('button', { name: /calculate/i }));
    expect(screen.getByText(/straight read/i)).toBeInTheDocument();
    expect(screen.getByText(/no interpolation/i)).toBeInTheDocument();
  });

  it('validates a non-numeric target', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    await user.type(screen.getByLabelText(/target/i), 'abc');
    await user.click(screen.getByRole('button', { name: /calculate/i }));
    expect(screen.getByText(/enter a number/i)).toBeInTheDocument();
  });

  it('offers the drill hand-off into practice after a computed result', async () => {
    const user = userEvent.setup();
    render(<SteamInterpolator tables={STEAM_TABLES} />);
    await user.type(screen.getByLabelText(/target/i), '250');
    await user.click(screen.getByRole('button', { name: /calculate/i }));
    const drillLink = screen.getByRole('link', { name: /take me to practice/i });
    expect(drillLink).toHaveAttribute('href', '/practice');
  });
});
