import { z } from 'zod';
import { ClassLevel } from '@/contracts';

/**
 * Form + server-action input schemas for the auth/accounts/onboarding module.
 * Shared by the react-hook-form resolvers (client) and the server actions
 * (re-validated server-side at the trust boundary — never trust the client).
 */

export const emailSchema = z.string().trim().min(1, 'Email is required').email('Enter a valid email');

/** Supabase enforces a 6-char minimum by default; mirror it for clear UX. */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Password is too long');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, 'Your name is required').max(120),
  email: emailSchema,
  password: passwordSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const magicLinkSchema = z.object({ email: emailSchema });
export type MagicLinkInput = z.infer<typeof magicLinkSchema>;

/** Phone sign-in — E.164 international format (what Supabase SMS OTP expects). */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use international format, e.g. +1 403 555 1234'));
export const phoneRequestSchema = z.object({ phone: phoneSchema });
export const phoneVerifySchema = z.object({
  phone: phoneSchema,
  token: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the text message'),
});

/** "Forgot password" — request a reset link for an email. */
export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** New-password step of the reset flow (mirrors the sign-up password rule). */
export const resetPasswordSchema = z.object({ password: passwordSchema });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** YYYY-MM-DD or empty (optional exam date). */
const examDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .optional()
  .or(z.literal(''));

/** Class-selection step (target class + optional exam date / goal). */
export const classStepSchema = z.object({
  targetClass: ClassLevel,
  examDate: examDateSchema,
  goal: z.string().trim().max(280, 'Keep your goal under 280 characters').optional().or(z.literal('')),
});
export type ClassStepInput = z.infer<typeof classStepSchema>;

export const updateProfileSchema = z.object({
  fullName: z.string().trim().max(120).optional().or(z.literal('')),
  displayName: z.string().trim().max(60).optional().or(z.literal('')),
  targetClass: ClassLevel.optional().or(z.literal('')),
  examDate: examDateSchema,
  goal: z.string().trim().max(280).optional().or(z.literal('')),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
