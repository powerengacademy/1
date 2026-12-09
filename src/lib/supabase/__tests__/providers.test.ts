import { describe, expect, it } from 'vitest';
import { parseEnabledProviders } from '../providers';

describe('parseEnabledProviders (GET /auth/v1/settings)', () => {
  it('lists only the providers switched on in Supabase', () => {
    expect(parseEnabledProviders({ external: { email: true, google: false, apple: false } })).toEqual(new Set(['email']));
    expect(parseEnabledProviders({ external: { email: true, google: true } }).has('google')).toBe(true);
  });
  it('treats a malformed reply as nothing enabled', () => {
    expect(parseEnabledProviders(null).size).toBe(0);
    expect(parseEnabledProviders({ external: 'x' }).size).toBe(0);
  });
});
