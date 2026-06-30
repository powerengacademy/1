import { describe, it, expect } from 'vitest';
import { resolveFocusedPaper } from '../focus';

describe('resolveFocusedPaper', () => {
  const inClass = new Set(['p-4a', 'p-4b']);

  it('returns the focused paper when it belongs to the class', () => {
    expect(resolveFocusedPaper('p-4a', inClass)).toBe('p-4a');
  });

  it('returns null (whole class) when no focus is set', () => {
    expect(resolveFocusedPaper(null, inClass)).toBeNull();
    expect(resolveFocusedPaper(undefined, inClass)).toBeNull();
  });

  it('ignores a focus that is not a paper in the current class (e.g. after switching class)', () => {
    expect(resolveFocusedPaper('p-3a1', inClass)).toBeNull();
  });

  it('returns null when the class has no papers', () => {
    expect(resolveFocusedPaper('p-4a', new Set())).toBeNull();
  });
});
