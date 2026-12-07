import 'server-only';
/**
 * @module coach-app/server
 * Reading and writing a learner's saved progress (table coach_progress, migration 0041).
 * Runs under the learner's own JWT: RLS limits every read and write to their own row.
 */
import { z } from 'zod';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { isProgress, type Progress } from './model';

export interface Saved {
  data: Progress;
  version: number;
}

export type WriteResult =
  | { ok: true; version: number }
  | { ok: false; reason: 'conflict'; server: Saved }
  | { ok: false; reason: 'auth' | 'invalid' | 'error' };

const MAX_BYTES = 1_500_000;
export const writeSchema = z.object({
  paperId: z.string().regex(/^[0-9][A-Z][0-9]?$/),
  baseVersion: z.number().int().nonnegative().nullable(),
  data: z.unknown(),
});

export async function loadProgress(paperId: string): Promise<Saved | null> {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('coach_progress')
    .select('data, version')
    .eq('user_id', user.id)
    .eq('paper_id', paperId)
    .maybeSingle();
  if (error) throw new Error(`coach_progress read failed: ${error.message}`);
  if (!data || !isProgress(data.data)) return null;
  return { data: data.data, version: data.version };
}

export async function loadName(): Promise<string | null> {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = createClient();
  const { data } = await supabase.from('profiles').select('full_name, display_name').eq('id', user.id).maybeSingle();
  const name = (data?.display_name || data?.full_name || '').trim();
  return name ? name.split(/\s+/)[0]! : null;
}

/**
 * Save with optimistic concurrency: the write names the version it was based on.
 * baseVersion null = first save (insert). A mismatch returns the newer server copy.
 */
export async function writeProgress(input: unknown): Promise<WriteResult> {
  const user = await getCachedUser();
  if (!user) return { ok: false, reason: 'auth' };
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success || !isProgress(parsed.data.data)) return { ok: false, reason: 'invalid' };
  const { paperId, baseVersion } = parsed.data;
  const data = parsed.data.data as Progress;
  if (data.paperId !== paperId) return { ok: false, reason: 'invalid' };
  if (JSON.stringify(data).length > MAX_BYTES) return { ok: false, reason: 'invalid' };

  const supabase = createClient();
  const json = data as unknown as Json;
  const authError = (e: { code?: string; message?: string } | null) =>
    !!e && (e.code === 'PGRST301' || e.code === '42501' || /jwt/i.test(e.message ?? ''));

  if (baseVersion === null) {
    const { error } = await supabase.from('coach_progress').insert({ user_id: user.id, paper_id: paperId, data: json, version: 1 });
    if (!error) return { ok: true, version: 1 };
    if (authError(error)) return { ok: false, reason: 'auth' };
    if (error.code !== '23505') return { ok: false, reason: 'error' };
  } else {
    const { data: rows, error } = await supabase
      .from('coach_progress')
      .update({ data: json, version: baseVersion + 1 })
      .eq('user_id', user.id)
      .eq('paper_id', paperId)
      .eq('version', baseVersion)
      .select('version');
    if (authError(error)) return { ok: false, reason: 'auth' };
    if (error) return { ok: false, reason: 'error' };
    if (rows && rows.length === 1) return { ok: true, version: rows[0]!.version };
  }
  // Someone else (another device) saved first, or the row vanished: hand back what's there.
  const { data: row, error } = await supabase
    .from('coach_progress')
    .select('data, version')
    .eq('user_id', user.id)
    .eq('paper_id', paperId)
    .maybeSingle();
  if (authError(error)) return { ok: false, reason: 'auth' };
  if (error) return { ok: false, reason: 'error' };
  if (!row) {
    // The row was deleted (a reset on another device): start it again from this copy.
    const { error: insErr } = await supabase.from('coach_progress').insert({ user_id: user.id, paper_id: paperId, data: json, version: 1 });
    return insErr ? { ok: false, reason: authError(insErr) ? 'auth' : 'error' } : { ok: true, version: 1 };
  }
  if (!isProgress(row.data)) return { ok: false, reason: 'error' };
  return { ok: false, reason: 'conflict', server: { data: row.data, version: row.version } };
}

/**
 * Reset: replace the row with a fresh document carrying `resetAt`, at a new version, so
 * every other device's next save conflicts, merges, and drops everything before the reset.
 */
export async function overwriteProgress(input: unknown): Promise<{ ok: true; version: number } | { ok: false }> {
  const user = await getCachedUser();
  if (!user) return { ok: false };
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success || !isProgress(parsed.data.data) || !(parsed.data.data as Progress).resetAt) return { ok: false };
  const { paperId } = parsed.data;
  const json = parsed.data.data as unknown as Json;
  const supabase = createClient();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await supabase.from('coach_progress').select('version').eq('user_id', user.id).eq('paper_id', paperId).maybeSingle();
    if (error) return { ok: false };
    if (!row) {
      const { error: e2 } = await supabase.from('coach_progress').insert({ user_id: user.id, paper_id: paperId, data: json, version: 1 });
      if (!e2) return { ok: true, version: 1 };
      continue;
    }
    const { data: rows } = await supabase.from('coach_progress').update({ data: json, version: row.version + 1 })
      .eq('user_id', user.id).eq('paper_id', paperId).eq('version', row.version).select('version');
    if (rows && rows.length === 1) return { ok: true, version: rows[0]!.version };
  }
  return { ok: false };
}
