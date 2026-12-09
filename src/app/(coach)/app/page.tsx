import { redirect } from 'next/navigation';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { PAPER_LOADERS } from '@/modules/coach-app/data/papers';

export const dynamic = 'force-dynamic';

const SCREENS = new Set(['', '/course', '/exams', '/review', '/grades', '/account', '/unlock']);

/**
 * /app: back to the paper you studied last; 3A2 if you haven't started one. ?to= names the
 * screen inside it (old routes land here, see middleware); other query parameters ride along.
 */
export default async function AppHome({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const to = typeof searchParams.to === 'string' && SCREENS.has(searchParams.to) ? searchParams.to : '';
  const rest = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) if (k !== 'to' && typeof v === 'string') rest.set(k, v);
  const query = rest.toString() ? `?${rest.toString()}` : '';
  const user = await getCachedUser();
  if (!user) redirect(`/coach/sign-in?next=${encodeURIComponent(`/app${to ? `?to=${to}` : ''}`)}`);
  const { data } = await createClient()
    .from('coach_progress').select('paper_id').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(5);
  const last = (data ?? []).map((r) => r.paper_id).find((id) => !!PAPER_LOADERS[id]);
  redirect(`/app/${(last ?? '3A2').toLowerCase()}${to}${query}`);
}
