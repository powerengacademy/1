import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AcademyHome } from '../components/academy-home';
import type { EnrolledClass } from '../select';

const classes: EnrolledClass[] = [
  { classLevel: '4th', slug: 'fourth-class', title: 'Fourth Class', isActive: true, progressPct: 42, examDate: '2026-09-01' },
  { classLevel: '3rd', slug: 'third-class', title: 'Third Class', isActive: false, progressPct: 0, examDate: null },
];

describe('AcademyHome', () => {
  it('renders a card with an Enter action for each enrolled class', () => {
    render(<AcademyHome classes={classes} />);
    expect(screen.getByRole('heading', { name: /fourth class/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /third class/i })).toBeInTheDocument();
    const enter = screen.getAllByRole('link', { name: /enter class/i });
    expect(enter).toHaveLength(2);
  });

  it('marks the active class and shows its exam target', () => {
    render(<AcademyHome classes={classes} />);
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText(/exam target: 2026-09-01/i)).toBeInTheDocument();
  });
});
