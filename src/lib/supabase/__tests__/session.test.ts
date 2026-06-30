import { describe, expect, it } from 'vitest';
import { decodeSupabaseSession, isExpired } from '../session';

function makeJwt(claims: Record<string, unknown>): string {
  const b64url = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(claims)}.sig`;
}
function cookie(session: object): string {
  return 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64');
}

describe('decodeSupabaseSession', () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const at = makeJwt({ sub: 'user-123', email: 'a@b.com', exp });

  it('decodes a base64- prefixed single cookie', () => {
    const d = decodeSupabaseSession([{ name: 'sb-ref-auth-token', value: cookie({ access_token: at }) }]);
    expect(d?.userId).toBe('user-123');
    expect(d?.email).toBe('a@b.com');
    expect(d?.expiresAt).toBe(exp * 1000);
  });

  it('reassembles chunked cookies in order', () => {
    const raw = cookie({ access_token: at });
    const mid = Math.floor(raw.length / 2);
    const d = decodeSupabaseSession([
      { name: 'sb-ref-auth-token.1', value: raw.slice(mid) },
      { name: 'sb-ref-auth-token.0', value: raw.slice(0, mid) },
    ]);
    expect(d?.userId).toBe('user-123');
  });

  it('ignores the PKCE code-verifier cookie', () => {
    const d = decodeSupabaseSession([
      { name: 'sb-ref-auth-token-code-verifier', value: 'noise' },
      { name: 'sb-ref-auth-token', value: cookie({ access_token: at }) },
    ]);
    expect(d?.userId).toBe('user-123');
  });

  it('returns null for missing/empty/corrupt cookies', () => {
    expect(decodeSupabaseSession([])).toBeNull();
    expect(decodeSupabaseSession([{ name: 'sb-ref-auth-token', value: '' }])).toBeNull();
    expect(decodeSupabaseSession([{ name: 'sb-ref-auth-token', value: 'base64-@@@' }])).toBeNull();
  });

  it('isExpired respects skew', () => {
    const soon = { userId: 'u', email: null, accessToken: at, expiresAt: Date.now() + 30_000 };
    expect(isExpired(soon, Date.now())).toBe(false);
    expect(isExpired(soon, Date.now(), 60_000)).toBe(true); // within 60s skew => refresh
  });
});
