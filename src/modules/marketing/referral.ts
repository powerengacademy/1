import { z } from 'zod';

/**
 * @module modules/marketing/referral
 * Pure helpers for the referral system: deterministic-but-unguessable code
 * generation and validation. Kept side-effect-free so they unit-test cleanly;
 * the DB write lives in actions.ts.
 */

/** Referral codes are uppercase alphanumerics, no ambiguous chars (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const REFERRAL_CODE_LENGTH = 8;

export const ReferralCode = z
  .string()
  .regex(new RegExp(`^[${CODE_ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`), 'Invalid referral code');

/**
 * Generate a referral code. Accepts an injectable RNG (defaults to Math.random)
 * so tests are deterministic. Not for cryptographic secrets — uniqueness is
 * enforced by a DB unique constraint, this just avoids collisions in practice.
 */
export function generateReferralCode(
  length: number = REFERRAL_CODE_LENGTH,
  rng: () => number = Math.random,
): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
  }
  return out;
}

/** Normalise a user-supplied code (trim + uppercase) before lookup/validation. */
export function normalizeReferralCode(input: string): string {
  return input.trim().toUpperCase();
}

/** True if a string is a structurally valid referral code. */
export function isValidReferralCode(input: string): boolean {
  return ReferralCode.safeParse(normalizeReferralCode(input)).success;
}
