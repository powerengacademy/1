import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/supabase/server';
import { CoachProvider } from '@/modules/coach-app/provider';
import { PAPER_ID } from '@/modules/coach-app/model';
import { loadName, loadProgress } from '@/modules/coach-app/server';

export const dynamic = 'force-dynamic';

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const user = await getCachedUser();
  if (!user) redirect('/coach/sign-in');
  const [saved, name] = await Promise.all([loadProgress(PAPER_ID), loadName()]);
  return (
    <CoachProvider userId={user.id} email={user.email ?? null} name={name} initial={saved?.data ?? null} initialVersion={saved?.version ?? null}>
      {children}
    </CoachProvider>
  );
}
