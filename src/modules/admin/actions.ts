'use server';

import { revalidatePath } from 'next/cache';
import { getProfile } from '@/modules/auth';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { sha256Hex } from '@/lib/site-lock';

/**
 * @module modules/admin/actions
 * Admin-only mutations for the founder dashboard. These use the SERVICE-ROLE
 * client, which BYPASSES RLS and the 0027 trust-change trigger, so the admin
 * role check in each action IS the security boundary — it mirrors the /admin
 * page gate (getProfile().role === 'admin'). Fails safe: a non-admin (or a
 * forged POST straight at this action) is a silent no-op.
 */

/**
 * Mark a self-reported exam outcome as VERIFIED (the founder confirmed the real
 * result). Only `verified` is changed — `passed` keeps the learner-submitted
 * value — so the north-star pass rate only ever counts results we have earned.
 * Migration 0027 locked this column to admin/service-role; this is how the
 * founder exercises that right from the dashboard.
 */
export async function verifyPassReport(formData: FormData): Promise<void> {
  const id = formData.get('id');
  if (typeof id !== 'string' || id.length === 0) return;

  // Same gate as the /admin page. MUST run before touching the service client.
  const profile = await getProfile();
  if (profile?.role !== 'admin') return;
  if (!isAdminConfigured()) return;

  const admin = createAdminClient();
  await admin.from('pass_reports').update({ verified: true }).eq('id', id);

  revalidatePath('/admin');
}

/**
 * Rebuild the Chief's knowledge base from OUR published lessons (Phase 2 of
 * the master blueprint — grounding). Admin-gated exactly like every action in
 * this module; all heavy lifting (guards, chunking, embeddings, idempotent
 * replace) lives in modules/tutor/ingest. Returns the run summary so the
 * admin console can show what happened (or why nothing could).
 */
export async function reindexKnowledgeBase(): Promise<import('@/modules/tutor/ingest').IngestResult> {
  const profile = await getProfile();
  if (profile?.role !== 'admin') {
    return {
      ok: false,
      reason: 'Not authorized.',
      lessonsScanned: 0,
      lessonsReindexed: 0,
      lessonsUnchanged: 0,
      chunksWritten: 0,
    };
  }
  const { ingestLessonsToKb } = await import('@/modules/tutor/ingest');
  return ingestLessonsToKb();
}

/**
 * EMERGENCY STOP (migration 0028). Take the public site offline instantly, or
 * restore it. Admin-gated (the service-role write bypasses RLS, so this role
 * check IS the boundary). When locking, an optional bypass password (hashed,
 * never stored in plaintext) turns the lock into a password wall; the optional
 * message is shown on the lock page. Admins always recover via /login -> /admin
 * (exempt from the lock). Requires SITE_LOCK_SECRET set for the password wall.
 */
export async function setSiteLockdown(formData: FormData): Promise<void> {
  const profile = await getProfile();
  if (profile?.role !== 'admin') return;
  if (!isAdminConfigured()) return;

  const action = formData.get('action');
  const message = (formData.get('message') as string | null)?.slice(0, 500)?.trim() || null;
  const password = ((formData.get('password') as string | null) ?? '').trim();

  const admin = createAdminClient();
  const now = new Date().toISOString();

  if (action === 'unlock') {
    await admin
      .from('site_settings')
      .update({ public_access: true, updated_at: now, updated_by: profile.id })
      .eq('id', true);
  } else if (action === 'lock') {
    const update: {
      public_access: boolean;
      maintenance_message: string | null;
      updated_at: string;
      updated_by: string;
      bypass_password_hash?: string | null;
    } = {
      public_access: false,
      maintenance_message: message,
      updated_at: now,
      updated_by: profile.id,
    };
    // Set a new bypass password, or 'clear' to remove it (hard maintenance).
    if (password.toLowerCase() === 'clear') update.bypass_password_hash = null;
    else if (password) update.bypass_password_hash = await sha256Hex(password);
    await admin.from('site_settings').update(update).eq('id', true);
  }

  revalidatePath('/admin');
}

/** Current lock state for the admin UI (service-role read; admin-gated). */
export async function getSiteLockState(): Promise<{
  publicAccess: boolean;
  message: string | null;
  hasBypass: boolean;
} | null> {
  const profile = await getProfile();
  if (profile?.role !== 'admin' || !isAdminConfigured()) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from('site_settings')
    .select('public_access, maintenance_message, bypass_password_hash')
    .eq('id', true)
    .maybeSingle();
  const row = data as
    | { public_access: boolean; maintenance_message: string | null; bypass_password_hash: string | null }
    | null;
  return {
    publicAccess: row?.public_access !== false,
    message: row?.maintenance_message ?? null,
    hasBypass: Boolean(row?.bypass_password_hash),
  };
}
