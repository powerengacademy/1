import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { EmailCaptureInput, ReferralEntryInput, flattenFieldErrors } from '../validation';

describe('validation: EmailCaptureInput', () => {
  it('accepts a valid email and lowercases/trims it', () => {
    const parsed = EmailCaptureInput.parse({ email: '  Test@Example.COM ', source: 'landing' });
    expect(parsed.email).toBe('test@example.com');
    expect(parsed.source).toBe('landing');
  });

  it('rejects an invalid email with a friendly message', () => {
    const res = EmailCaptureInput.safeParse({ email: 'nope' });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(flattenFieldErrors(res.error).email).toBe('Enter a valid email address.');
    }
  });

  it('rejects a non-empty honeypot (company)', () => {
    const res = EmailCaptureInput.safeParse({ email: 'a@b.com', company: 'bot' });
    expect(res.success).toBe(false);
  });
});

describe('validation: ReferralEntryInput', () => {
  it('accepts a valid referrer email', () => {
    const parsed = ReferralEntryInput.parse({ email: 'ref@errer.com' });
    expect(parsed.email).toBe('ref@errer.com');
  });
});

describe('validation: flattenFieldErrors', () => {
  it('returns one message per field, keeping the first', () => {
    const schema = z.object({ email: z.string().email(), name: z.string().min(2) });
    const res = schema.safeParse({ email: 'x', name: 'a' });
    expect(res.success).toBe(false);
    if (!res.success) {
      const flat = flattenFieldErrors(res.error);
      expect(Object.keys(flat).sort()).toEqual(['email', 'name']);
      expect(typeof flat.email).toBe('string');
    }
  });
});
