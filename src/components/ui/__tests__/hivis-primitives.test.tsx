import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Nameplate, PipeBand, HazardStripe, Button } from '@/components/ui';

describe('Nameplate', () => {
  it('renders the paper code as readable text with four decorative rivets', () => {
    const { container } = render(<Nameplate>3A2</Nameplate>);
    expect(screen.getByText('3A2')).toBeInTheDocument();
    const plate = container.querySelector('[data-nameplate]')!;
    expect(plate.querySelectorAll('[aria-hidden="true"]')).toHaveLength(4);
    expect(plate.className).toContain('font-mono');
    expect(plate.className).toContain('uppercase');
  });

  it('supports the iron tone and small size', () => {
    const { container } = render(
      <Nameplate tone="iron" size="sm" className="extra">
        4B
      </Nameplate>,
    );
    const plate = container.querySelector('[data-nameplate]')!;
    expect(plate.getAttribute('data-tone')).toBe('iron');
    expect(plate.className).toContain('bg-iron-800');
    expect(plate.className).toContain('h-6');
    expect(plate.className).toContain('extra');
  });
});

describe('PipeBand', () => {
  it('shows the label as text and hides the flow arrow from assistive tech', () => {
    const { container } = render(<PipeBand label="Questions" />);
    expect(screen.getByText('Questions')).toBeInTheDocument();
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('defaults to the hi-vis band with ink text', () => {
    const { container } = render(<PipeBand label="Mocks" />);
    const band = container.querySelector('[data-pipe-band]')!;
    expect(band.className).toContain('bg-hivis');
    expect(band.className).toContain('text-text');
  });

  it.each([
    ['blueprint', 'bg-accent'],
    ['iron', 'bg-iron'],
  ] as const)('applies the %s tone', (tone, cls) => {
    const { container } = render(<PipeBand label="Readiness" tone={tone} />);
    expect(container.querySelector('[data-pipe-band]')!.className).toContain(cls);
  });
});

describe('HazardStripe', () => {
  it('is purely decorative and honours the height prop', () => {
    const { container } = render(<HazardStripe height={12} />);
    const stripe = container.querySelector('[data-hazard-stripe]') as HTMLElement;
    expect(stripe.getAttribute('aria-hidden')).toBe('true');
    expect(stripe.style.height).toBe('12px');
  });
});

describe('Button primary is the hi-vis action', () => {
  it('uses the yellow fill with ink text', () => {
    render(<Button>Take the free check</Button>);
    const btn = screen.getByRole('button', { name: 'Take the free check' });
    expect(btn.className).toContain('bg-hivis');
    expect(btn.className).toContain('text-text');
    expect(btn.className).toContain('focus-visible:ring-accent');
  });

  it('ghost secondary is ink on white with a blueprint hover', () => {
    render(<Button variant="ghost">Log in</Button>);
    const btn = screen.getByRole('button', { name: 'Log in' });
    expect(btn.className).toContain('bg-surface-1');
    expect(btn.className).toContain('hover:text-accent');
  });
});
