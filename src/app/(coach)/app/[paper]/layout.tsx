import { notFound, redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/supabase/server';
import { CoachProvider } from '@/modules/coach-app/provider';
import { PaperProvider } from '@/modules/coach-app/paper-provider';
import { PAPER_LOADERS } from '@/modules/coach-app/data/papers';
import { loadName, loadProgress } from '@/modules/coach-app/server';
import { loadPaperAccess } from '@/modules/coach-app/access-server';
import { AccessProvider } from '@/modules/coach-app/access-context';

export const dynamic = 'force-dynamic';

/** One paper's learner app: /app/3a2/… Signed-in learners only; one progress document per paper. */
export default async function PaperLayout({ children, params }: { children: React.ReactNode; params: { paper: string } }) {
  const paperId = params.paper.toUpperCase();
  if (params.paper !== params.paper.toLowerCase()) redirect(`/app/${params.paper.toLowerCase()}`);
  if (!PAPER_LOADERS[paperId]) notFound();
  const user = await getCachedUser();
  if (!user) redirect(`/coach/sign-in?next=${encodeURIComponent(`/app/${params.paper}`)}`);
  const [saved, name, access] = await Promise.all([loadProgress(paperId), loadName(), loadPaperAccess(paperId)]);
  return (
    <PaperProvider paperId={paperId}>
      <AccessProvider access={access}>
      <CoachProvider key={paperId} paperId={paperId} userId={user.id} email={user.email ?? null} name={name}
        initial={saved?.data ?? null} initialVersion={saved?.version ?? null}>
        {children}
      </CoachProvider>
      </AccessProvider>
    </PaperProvider>
  );
}
