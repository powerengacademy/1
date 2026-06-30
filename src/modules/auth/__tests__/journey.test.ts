import { describe, expect, it } from 'vitest';
import { JOURNEY_ROUTE, resolveJourneyStep, type JourneyState } from '../journey';

const base: JourneyState = { hasUser: false, targetClass: null, hasCompletedDiagnostic: false };

describe('resolveJourneyStep', () => {
  it('sends an anonymous visitor to signup', () => {
    const r = resolveJourneyStep(base);
    expect(r.step).toBe('signup');
    expect(r.href).toBe('/signup');
    expect(r.onboardingComplete).toBe(false);
  });

  it('sends a signed-in learner with no class to class selection', () => {
    const r = resolveJourneyStep({ ...base, hasUser: true });
    expect(r.step).toBe('class');
    expect(r.href).toBe('/onboarding/class');
  });

  it('sends a learner with a class but no diagnostic to the diagnostic', () => {
    const r = resolveJourneyStep({ hasUser: true, targetClass: '4th', hasCompletedDiagnostic: false });
    expect(r.step).toBe('diagnostic');
    expect(r.href).toBe('/onboarding/diagnostic');
  });

  it('treats a finished learner as complete -> curriculum', () => {
    const r = resolveJourneyStep({ hasUser: true, targetClass: '3rd', hasCompletedDiagnostic: true });
    expect(r.step).toBe('curriculum');
    expect(r.href).toBe('/academy');
    expect(r.onboardingComplete).toBe(true);
  });

  it('never reports complete before the diagnostic is done', () => {
    for (const s of [
      base,
      { ...base, hasUser: true },
      { hasUser: true, targetClass: '5th' as const, hasCompletedDiagnostic: false },
    ]) {
      expect(resolveJourneyStep(s).onboardingComplete).toBe(false);
    }
  });

  it('every step maps to a concrete route', () => {
    for (const href of Object.values(JOURNEY_ROUTE)) {
      expect(href.startsWith('/')).toBe(true);
    }
  });
});
