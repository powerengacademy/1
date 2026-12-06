import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RangeScale, ReadingTrend } from '../reading-gauge';

const TRACE = [
  { label: 'Thu', point: null },
  { label: 'Fri', point: 30 },
  { label: 'Sat', point: 34 },
  { label: 'Sun', point: null },
  { label: 'Mon', point: 41 },
  { label: 'Tue', point: 45 },
  { label: 'Today', point: 48 },
];

describe('ReadingTrend', () => {
  it('waits for two days of readings before drawing a line', () => {
    render(<ReadingTrend trace={TRACE.map((d, i) => ({ ...d, point: i === 6 ? 48 : null }))} passMark={65} />);
    expect(screen.getByText(/appears once you have readings on two different days/)).toBeTruthy();
  });

  it('draws one dot per reading, breaks the line over a missing day, labels the newest', () => {
    const { container } = render(<ReadingTrend trace={TRACE} passMark={65} />);
    expect(container.querySelectorAll('circle')).toHaveLength(5);
    expect(container.querySelectorAll('path')).toHaveLength(2); // Fri–Sat, Mon–Today
    expect(screen.getByText('Today: 48')).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Sun no reading');
  });

  it('shows any day on hover', () => {
    const { container } = render(<ReadingTrend trace={TRACE} passMark={65} />);
    fireEvent.mouseEnter(container.querySelectorAll('rect')[2]!);
    expect(screen.getByText('Sat: 34')).toBeTruthy();
  });
});

describe('RangeScale', () => {
  it('places the range, the mark and the pass line by percentage', () => {
    const { container } = render(<RangeScale point={22} low={2} high={43} passMark={65} />);
    const html = container.innerHTML;
    expect(html).toContain('left: 2%');
    expect(html).toContain('left: 22%');
    expect(html).toContain('left: 65%');
    expect(screen.getByText('if the rest goes the same')).toBeTruthy();
  });
});
