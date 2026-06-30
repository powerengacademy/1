import Link from 'next/link';
import { Compass } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { getCachedUser } from '@/lib/supabase/server';

/**
 * App-wide 404. A calm, on-brand dead-end recovery (not a white screen). The
 * recovery target is auth-aware: a signed-in learner is returned to their learning
 * hub (/learn), never dumped onto the marketing landing's acquisition funnel; only
 * anonymous visitors land on the public home.
 */
export default async function NotFound() {
  let signedIn = false;
  try {
    signedIn = (await getCachedUser()) !== null;
  } catch {
    signedIn = false;
  }
  const href = signedIn ? '/learn' : '/';
  const label = signedIn ? 'Back to your learning' : 'Back to safety';

  return (
    <main className="grid min-h-dvh place-items-center">
      <EmptyState
        icon={Compass}
        title="We can't find that page"
        description="The page you're after may have moved or never existed. Let's get you back on track."
        action={
          <Button asChild className="min-h-[44px]">
            <Link href={href}>{label}</Link>
          </Button>
        }
      />
    </main>
  );
}
