import { redirect } from 'next/navigation';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { PAPER_LOADERS } from '@/modules/coach-app/data/papers';

export const dynamic = 'force-dynamic';

/** /app: back to the paper you studied last; 3A2 if you haven't started one. */
export default async function AppHome() {
  const user = await getCachedUser();
  if (!user) redirect('/coach/sign-in?next=/app');
  const { data } = await createClient()
    .from('coach_progress').select('paper_id').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(5);
  const last = (data ?? []).map((r) => r.paper_id).find((id) => !!PAPER_LOADERS[id]);
  redirect(`/app/${(last ?? '3A2').toLowerCase()}`);
}
