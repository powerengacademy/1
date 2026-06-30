import { describe, expect, it } from 'vitest';
import { stripAssessmentTag } from '../assessment';

describe('stripAssessmentTag (the [[ASSESS]] leak guard)', () => {
  it('removes a complete trailing tag', () => {
    expect(stripAssessmentTag('Good work.\n\n[[ASSESS: correct]]')).toBe('Good work.\n\n');
  });
  it('removes an unterminated tag once the full marker appears', () => {
    expect(stripAssessmentTag('Nice. [[ASSESS: cor')).toBe('Nice. ');
  });
  it('leaves normal text untouched', () => {
    expect(stripAssessmentTag('A relief valve protects the boiler.')).toBe('A relief valve protects the boiler.');
  });
});
