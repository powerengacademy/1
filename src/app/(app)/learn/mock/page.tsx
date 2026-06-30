import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Eyebrow } from '@/components/ui';
import { loadLearnerPapers } from '@/modules/learning/data';
import { loadEntitlementSet } from '@/modules/payments/data';
import { resolveAccess } from '@/modules/payments/access-resolver';
import { UpgradeWall } from '@/modules/payments/components/upgrade-wall';

export const metadata: Metadata = { title: 'Mock exams' };
export const dynamic = 'force-dynamic';

/** Pick a paper to sit a full, timed, weighted mock — the readiness instrument. */
export default async function MockIndexPage() {
  const data = await loadLearnerPapers();
  const set = data ? await loadEntitlementSet() : null;
  // No paid access to this class at all (free tier) — the mock instrument is paid.
  if (data && set && !resolveAccess(set, data.courseId).hasAccess) {
    return (
      <UpgradeWall
        feature="Mock exams"
        reason="Full timed mock papers at the real exam weightings are part of a paid plan. Your first lesson stays open on the free plan."
      />
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <header className="flex flex-col gap-1">
        <Eyebrow>Mock exams</Eyebrow>
        <h1 className="font-serif text-display-2 font-semibold text-text">Sit a full timed paper</h1>
        <p className="text-body text-text-secondary">
          Each mock samples every objective at the real exam weightings, under the clock. Keep
          passing them at 70%+ (with no remaining gaps) to be exam-ready.
        </p>
      </header>

      {!data || data.papers.length === 0 ? (
        <Card padding="lg" className="flex flex-col gap-2">
          <Badge tone="neutral">In preparation</Badge>
          <p className="text-body text-text-secondary">No papers are available for your class yet.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {data.papers.map((p) => {
            const owned = set ? resolveAccess(set, data.courseId, p.id).hasAccess : false;
            return (
              <Card key={p.id} padding="lg" className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                  <span className="font-serif text-h3 font-semibold text-text">{p.code}</span>
                  <span className="truncate text-body text-text-secondary">{p.title} · 100 questions · timed</span>
                </div>
                {owned ? (
                  <Button asChild>
                    <Link href={`/learn/mock/${p.id}`}>Start mock</Link>
                  </Button>
                ) : (
                  <Button asChild variant="ghost">
                    <Link href="/upgrade">Unlock</Link>
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Button asChild variant="ghost"><Link href="/learn">Back to your path</Link></Button>
    </section>
  );
}
