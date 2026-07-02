import { describe, expect, it } from 'vitest';
import {
  EASE_LAND,
  EASE_MACHINE,
  EASE_PRESS,
  SPRING_MACHINED,
  SPRING_NEEDLE,
  T,
  D,
  VIEW_GRID,
  VIEW_HEADING,
  VIEW_SOLO,
  engraveIn,
  ironRise,
  ledgerCascade,
  ledgerRow,
  plateCascade,
  stampLand,
  STAMP_REDUCED,
  ANNUNCIATOR_REDUCED,
} from '../motion';

/**
 * The vocabulary IS the design system — a refactor must not silently change
 * the numbers. Snapshot the load-bearing values.
 */
describe('FORGE motion vocabulary', () => {
  it('locks the eases', () => {
    expect(EASE_MACHINE).toEqual([0.2, 0.8, 0.2, 1]);
    expect(EASE_PRESS).toEqual([0.16, 1, 0.3, 1]);
    expect(EASE_LAND).toEqual([0.42, 0, 0.05, 1]);
  });

  it('locks the springs (machined ≈ critically damped; needle underdamped)', () => {
    expect(SPRING_MACHINED).toMatchObject({ stiffness: 340, damping: 36, mass: 0.9 });
    expect(SPRING_NEEDLE).toMatchObject({ stiffness: 120, damping: 16 });
  });

  it('locks durations, distances and viewport presets', () => {
    expect(T).toMatchObject({ plate: 0.55, iron: 0.62, engrave: 0.5, draw: 0.45, fill: 0.8 });
    expect(D).toEqual({ engraveY: 14, plateY: 18, ledgerY: 10, ironY: 20 });
    expect(VIEW_HEADING).toEqual({ once: true, amount: 0.6 });
    expect(VIEW_SOLO).toEqual({ once: true, amount: 0.3 });
    expect(VIEW_GRID).toMatchObject({ once: true, amount: 0.15 });
  });

  it('cascades tighten for big grids so intros stay under ~0.9s', () => {
    const small = plateCascade(4).enter as { transition: { staggerChildren: number } };
    const big = plateCascade(8).enter as { transition: { staggerChildren: number } };
    expect(small.transition.staggerChildren).toBe(0.07);
    expect(big.transition.staggerChildren).toBe(0.05);
    const ledger = ledgerCascade.enter as { transition: { staggerChildren: number } };
    expect(ledger.transition.staggerChildren).toBe(0.08);
  });

  it('keyframed variants carry explicit reduced-motion finals', () => {
    expect(STAMP_REDUCED).toEqual({ opacity: 1, scale: 1, rotate: 0 });
    expect(ANNUNCIATOR_REDUCED).toEqual({ opacity: 1 });
    // stampLand's last keyframe must equal the reduced final (parity law).
    const enter = stampLand.enter as { scale: number[]; rotate: number[]; opacity: number[] };
    expect(enter.scale[enter.scale.length - 1]).toBe(STAMP_REDUCED.scale);
    expect(enter.rotate[enter.rotate.length - 1]).toBe(STAMP_REDUCED.rotate);
    expect(enter.opacity[enter.opacity.length - 1]).toBe(STAMP_REDUCED.opacity);
  });

  it('entrance variants move on transform/opacity only', () => {
    for (const v of [engraveIn, ironRise, ledgerRow]) {
      const initial = v.initial as Record<string, unknown>;
      expect(Object.keys(initial).sort()).toEqual(['opacity', 'y']);
    }
  });
});
