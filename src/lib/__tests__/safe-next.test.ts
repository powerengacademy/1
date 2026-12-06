import { describe, expect, it } from 'vitest';
import { safeNextPath } from '../safe-next';

describe('safeNextPath', () => {
  it('keeps same-site paths with queries', () => {
    expect(safeNextPath('/start?plan=monthly&paper=4A')).toBe('/start?plan=monthly&paper=4A');
  });
  it.each(['//evil.com', '/\\evil.com', 'https://evil.com', 'evil.com', '', null, undefined])(
    'rejects %s',
    (v) => {
      expect(safeNextPath(v as string)).toBeNull();
    },
  );
});
