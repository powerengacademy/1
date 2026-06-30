import { describe, it, expect } from 'vitest';
import { createAccountSchema } from '../schemas';

/**
 * Regression guard for the end-of-funnel account-creation payload. The live bug:
 * the anonymous funnel sends `persona: ''` (it has no persona step), and a bare
 * `Persona.optional()` rejected '' with "Invalid enum value ... received ''",
 * blocking signup at the email+password step. persona must tolerate '' like the
 * other optional funnel fields (pace / paperCode / targetDate).
 */
const base = {
  email: 'admin@example.com',
  password: 'a-strong-password',
  firstName: 'Nidal',
  targetClass: '4th',
};

describe('createAccountSchema', () => {
  it('accepts an empty persona string (what the anonymous funnel submits)', () => {
    expect(createAccountSchema.safeParse({ ...base, persona: '' }).success).toBe(true);
  });

  it('accepts a valid persona', () => {
    expect(createAccountSchema.safeParse({ ...base, persona: 'retaking' }).success).toBe(true);
  });

  it('accepts empty optional pace / paperCode / targetDate together', () => {
    const r = createAccountSchema.safeParse({ ...base, persona: '', pace: '', paperCode: '', targetDate: '' });
    expect(r.success).toBe(true);
  });

  it('still rejects a non-empty INVALID persona', () => {
    expect(createAccountSchema.safeParse({ ...base, persona: 'nope' }).success).toBe(false);
  });

  it('requires the core fields (email, password>=8, firstName, targetClass)', () => {
    expect(createAccountSchema.safeParse({ email: 'x@y.com', password: 'short' }).success).toBe(false);
  });
});
