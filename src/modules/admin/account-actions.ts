'use server';

import { revalidatePath } from 'next/cache';
import { getProfile } from '@/modules/auth';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { SITE } from '@/contracts';

/**
 * @module modules/admin/account-actions
 * Per-user account mutations for the admin user-detail page. Same security
 * model as modules/admin/actions: the service-role client BYPASSES RLS, so the
 * role === 'admin' gate in each action IS the boundary. Every action returns
 * an { ok, message } the panel surfaces verbatim — an admin needs to know
 * exactly what happened, never a silent no-op.
 */

export interface AccountActionResult {
  ok: boolean;
  message: string;
}

const NOT_AUTHORIZED: AccountActionResult = { ok: false, message: 'Not authorized.' };

/** The shared gate: returns the calling admin's profile, or null. */
async function requireAdmin() {
  const profile = await getProfile();
  if (profile?.role !== 'admin' || !isAdminConfigured()) return null;
  return profile;
}

/**
 * Set a brand-new password on the user's account (GoTrue admin API). For the
 * founder resetting an account by hand — e.g. while reset EMAILS are down —
 * so tell the learner their new password through a channel you trust.
 */
export async function adminSetUserPassword(
  userId: string,
  password: string,
): Promise<AccountActionResult> {
  if (!(await requireAdmin())) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };
  const pw = password.trim();
  if (pw.length < 8) return { ok: false, message: 'Password must be at least 8 characters.' };
  if (pw.length > 72) return { ok: false, message: 'Password must be 72 characters or fewer.' };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { password: pw });
  if (error) return { ok: false, message: `Could not set password: ${error.message}` };
  return { ok: true, message: 'Password updated. Share it with the user securely.' };
}

/** Email the user a password-reset link (requires working auth SMTP). */
export async function adminSendPasswordReset(userId: string): Promise<AccountActionResult> {
  if (!(await requireAdmin())) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };

  const admin = createAdminClient();
  const { data, error: lookupError } = await admin.auth.admin.getUserById(userId);
  const email = data?.user?.email;
  if (lookupError || !email) return { ok: false, message: 'Could not find that user.' };

  const { error } = await admin.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE.url}/auth/callback?next=/reset-password`,
  });
  if (error) return { ok: false, message: `Send failed: ${error.message}` };
  return { ok: true, message: `Reset link sent to ${email}.` };
}

/** Manually mark the user's email confirmed (e.g. when confirmation emails bounced). */
export async function adminConfirmEmail(userId: string): Promise<AccountActionResult> {
  if (!(await requireAdmin())) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
  if (error) return { ok: false, message: `Could not confirm email: ${error.message}` };
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: 'Email marked confirmed.' };
}

/**
 * Grant complimentary All-Access: a subscriptions row with NO Stripe ids
 * (tier all_access, status active) — the entitlement resolver treats it
 * exactly like a paid subscription, and the null stripe_subscription_id is
 * what marks it as a comp we can find and revoke later.
 */
export async function adminGrantAllAccessComp(userId: string): Promise<AccountActionResult> {
  if (!(await requireAdmin())) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('subscriptions')
    .select('id')
    .eq('user_id', userId)
    .is('stripe_subscription_id', null)
    .eq('tier', 'all_access')
    .in('status', ['active', 'trialing'])
    .maybeSingle();
  if (existing) return { ok: false, message: 'This user already has comp All-Access.' };

  const { error } = await admin.from('subscriptions').insert({
    user_id: userId,
    tier: 'all_access',
    status: 'active',
  });
  if (error) return { ok: false, message: `Could not grant access: ${error.message}` };
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: 'Comp All-Access granted.' };
}

/** Revoke a previously granted comp (only rows with NO Stripe subscription id — a
 *  real paid subscription must be cancelled in Stripe so billing actually stops). */
export async function adminRevokeAllAccessComp(userId: string): Promise<AccountActionResult> {
  if (!(await requireAdmin())) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('subscriptions')
    .update({ status: 'canceled' })
    .eq('user_id', userId)
    .is('stripe_subscription_id', null)
    .eq('tier', 'all_access')
    .in('status', ['active', 'trialing'])
    .select('id');
  if (error) return { ok: false, message: `Could not revoke: ${error.message}` };
  if (!data?.length) return { ok: false, message: 'No comp All-Access to revoke.' };
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: 'Comp All-Access revoked.' };
}

/**
 * Permanently delete the account (auth user + cascading app rows). Requires the
 * caller to retype the user's email exactly, and never deletes the calling
 * admin. Paid Stripe subscriptions must be cancelled in Stripe separately.
 */
export async function adminDeleteUser(
  userId: string,
  confirmEmail: string,
): Promise<AccountActionResult> {
  const me = await requireAdmin();
  if (!me) return NOT_AUTHORIZED;
  if (!userId) return { ok: false, message: 'Missing user id.' };
  if (userId === me.id) return { ok: false, message: 'You cannot delete your own admin account.' };

  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  const email = data?.user?.email;
  if (!email) return { ok: false, message: 'Could not find that user.' };
  if (confirmEmail.trim().toLowerCase() !== email.toLowerCase()) {
    return { ok: false, message: 'Confirmation email does not match — nothing was deleted.' };
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { ok: false, message: `Delete failed: ${error.message}` };
  revalidatePath('/admin/users');
  return { ok: true, message: `Account ${email} deleted.` };
}
