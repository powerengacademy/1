'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { updateRow } from '@/modules/auth/db';
import { syncAccessWindowToExamDate } from '@/modules/payments/fulfillment';

export interface BankActionState {
  ok: boolean;
  error?: string;
  /** True after a successful save (for a quiet confirmation). */
  saved?: boolean;
}

const ExamDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date')
  .refine((d) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    const now = Date.now();
    return t > now - 86_400_000 && t < now + 2 * 365 * 86_400_000;
  }, 'Pick a date in the next two years');

/** Today's one-field exam date setter: drives the countdown and the daily pace. */
export async function setBankExamDate(_prev: BankActionState, form: FormData): Promise<BankActionState> {
  const parsed = ExamDate.safeParse(String(form.get('examDate') ?? ''));
  if (!parsed.success) return { ok: false, error: parsed.error.errors[0]?.message ?? 'Pick a date' };
  const user = await getCachedUser();
  if (!user) return { ok: false, error: 'Your session expired. Log in again.' };
  try {
    await updateRow(createClient(), 'profiles', { exam_date: parsed.data }, { column: 'id', value: user.id });
  } catch {
    return { ok: false, error: "That didn't save. Try again." };
  }
  try {
    await syncAccessWindowToExamDate(user.id, parsed.data);
  } catch {
    // best-effort, as on the account page
  }
  revalidatePath('/bank');
  revalidatePath('/bank/account');
  return { ok: true, saved: true };
}
