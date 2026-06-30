import { describe, it, expect } from 'vitest';
import {
  PERSONAS,
  PERSONA_OPTIONS,
  personaCopy,
  isPersona,
  CLASS_CAREER_FRAMING,
} from '../personas';
import { CLASS_LEVELS } from '@/contracts';

describe('persona model', () => {
  it('exposes one option per persona', () => {
    expect(PERSONA_OPTIONS.map((o) => o.id).sort()).toEqual([...PERSONAS].sort());
  });

  it('isPersona narrows correctly', () => {
    expect(isPersona('retaking')).toBe(true);
    expect(isPersona('nope')).toBe(false);
    expect(isPersona(null)).toBe(false);
  });

  it('weaves the name and class into every beat', () => {
    const copy = personaCopy('leveling_up', 'Sam', '3rd Class');
    expect(copy.welcomeFollowup).toContain('Sam');
    expect(copy.revealFraming).toContain('3rd Class');
    expect(copy.paywallHeadline).toContain('3rd Class');
    expect(copy.paywallSubline.length).toBeGreaterThan(10);
  });

  it('re-takers get readiness / anti-gamble framing', () => {
    const copy = personaCopy('retaking', 'Lee', '2nd Class');
    expect(`${copy.welcomeFollowup} ${copy.paywallSubline}`.toLowerCase()).toMatch(
      /know|provably|ready|gamb/,
    );
  });

  it('starters get reassurance', () => {
    const copy = personaCopy('starting_out', 'Pat', '4th Class');
    expect(copy.welcomeFollowup.toLowerCase()).toMatch(/don’t need to know|foundation|start/);
  });

  it('falls back gracefully with an empty name', () => {
    const copy = personaCopy('starting_out', '', '4th Class');
    expect(copy.welcomeFollowup).toContain('there');
  });

  it('has career framing for every class level', () => {
    for (const c of CLASS_LEVELS) {
      expect(CLASS_CAREER_FRAMING[c]).toBeTruthy();
    }
  });
});
