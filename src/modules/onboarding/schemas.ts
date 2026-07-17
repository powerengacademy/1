import { z } from 'zod';
import { ClassLevel } from '@/contracts';
import { todayInTimeZone } from '@/lib/dates';
import { PERSONAS } from './personas';
import { PACES } from './pacing';

/**
 * @module modules/onboarding/schemas
 * Zod input schemas for the redesigned onboarding journey. Shared by the server
 * actions (re-validated at the trust boundary — never trust the client) and the
 * client step components. Kept dependency-light (no server-only) so they import
 * cleanly into both worlds and into unit tests.
 */

export const Persona = z.enum(PERSONAS);
export const StudyPace = z.enum(PACES);

/**
 * YYYY-MM-DD (a real calendar date) or empty. Fix 7: a booked exam date must be
 * today or later — comparing ISO strings is a correct date ordering. UTC "today"
 * is deliberate here: a sync Zod refine can't read the profile's timezone, and
 * UTC matches the rest of the pacing engine (addWeeksIso/daysBetween).
 */
export const targetDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a target date')
  .refine((d) => d >= todayInTimeZone('UTC'), 'Pick today or a date in the future')
  .optional()
  .or(z.literal(''));

/** Step: aspiration welcome — capture a low-friction first name. */
export const nameStepSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Tell us your first name')
    .max(60, 'That name is a little long'),
});
export type NameStepInput = z.infer<typeof nameStepSchema>;

/** Step: persona detect — "what brings you here?". */
export const personaStepSchema = z.object({
  persona: Persona,
});
export type PersonaStepInput = z.infer<typeof personaStepSchema>;

/** Step: choose class + an honest target date. */
export const classDateStepSchema = z.object({
  targetClass: ClassLevel,
  targetDate: targetDateSchema,
});
export type ClassDateStepInput = z.infer<typeof classDateStepSchema>;

/** Step: pick a committed pace at the reveal. */
export const paceStepSchema = z.object({
  pace: StudyPace,
});
export type PaceStepInput = z.infer<typeof paceStepSchema>;

/**
 * Email capture at the reveal, carrying the segmentation context (class,
 * diagnostic readiness, target date, pace, and where they stopped). This is the
 * segmented lead list payload — see modules/onboarding/actions.captureRevealEmail.
 */
export const revealEmailSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email').email('Enter a valid email'),
  /** CASL: explicit consent to value-first emails. Must be true to subscribe. */
  consent: z.coerce.boolean().optional(),
  /** Where the learner was when they entered email: the reveal or the paywall. */
  stoppedAt: z.enum(['reveal', 'paywall']).optional(),
  /** Honeypot — bots fill hidden fields; must be empty. */
  company: z.string().max(0).optional(),
});
export type RevealEmailInput = z.infer<typeof revealEmailSchema>;

/** A password for the end-of-funnel account creation (mirrors auth's min-8 rule). */
const accountPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Password is too long');

/**
 * End-of-funnel ACCOUNT CREATION — the anonymous funnel collected everything in
 * client state; this is the single trust-boundary payload that creates the
 * account at peak investment (right after the pathway reveal). Re-validated
 * server-side in createAccountFromFunnel. `diagnostic` is the raw answers JSON
 * (validated/parsed by the same diagnostic baseline writer the engine expects).
 */
export const createAccountSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email').email('Enter a valid email'),
  password: accountPasswordSchema,
  firstName: z.string().trim().min(1, 'Tell us your first name').max(60, 'That name is a little long'),
  // Tolerate the empty string the client sends when no persona was chosen (mirrors how
  // pace/paperCode/targetDate are handled below) — a bare `.optional()` rejects '' with
  // "Invalid enum value ... received ''", which blocked end-of-funnel account creation.
  persona: Persona.optional().or(z.literal('')),
  targetClass: ClassLevel,
  /** The specific paper chosen in exam-select (e.g. '4A','3A1') — scopes the path to
   * the paper the learner is writing instead of the whole class. */
  paperCode: z.string().trim().max(8).optional().or(z.literal('')),
  targetDate: targetDateSchema,
  pace: StudyPace.optional().or(z.literal('')),
  /** Raw diagnostic answers JSON held in client state through the funnel. */
  diagnostic: z.string().optional(),
  /** The device's IANA timezone (Intl) so the new profile starts with correct
   *  day boundaries; validated server-side (lib/dates) before it is stored. */
  timezone: z.string().max(64).optional().or(z.literal('')),
  /** CASL consent for value-first lifecycle email (optional lead capture). */
  consent: z.coerce.boolean().optional(),
  /** Honeypot — bots fill hidden fields; must be empty. */
  company: z.string().max(0).optional(),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
