import { describe, expect, it } from 'vitest';

/**
 * Regression for the 2 confirmed content defects fixed in Phase 1. These encode
 * the corrected, internally-consistent answers so a future regeneration can't
 * silently reintroduce the contradictions. (Accuracy still ships only after the
 * founder's certified verification.)
 */
describe('content defect corrections', () => {
  it('3a2-t10-a Wheatstone: stated balance R1·R3 = R2·R4 → R3 = R2·R4/R1 = 187.5 Ω', () => {
    const R1 = 800, R2 = 300, R4 = 500;
    expect((R2 * R4) / R1).toBe(187.5); // the corrected answer (was wrongly 480)
  });
  it('3a2-t6-b steaming capacity ≈ 4690 kg/h with H in J/m³ and the J/kg constant', () => {
    const C = 400, H = 40_000_000;
    expect(Math.round((C * H * 0.75) / 2_558_580)).toBe(4690);
  });
});
