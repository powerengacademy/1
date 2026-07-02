import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Card, SectionHeading } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { loadAdminUserDetail } from '@/modules/admin/users';
import { AccountActionsPanel } from '@/modules/admin/components/account-actions-panel';

export const metadata: Metadata = {
  title: 'Admin · User',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <span className="text-label uppercase tracking-label text-text-muted">{label}</span>
      <span className="text-body-sm text-text">{value}</span>
    </div>
  );
}

/** Full per-user admin detail: identity, onboarding, plan/entitlements, progress, and the
 *  analytics_events activity log. Hard-gated on role === 'admin'. */
export default async function AdminUserDetailPage({
  params,
}: {
  params: { userId: string };
}) {
  const me = await getProfile();
  if (me?.role !== 'admin') notFound();

  const u = await loadAdminUserDetail(params.userId);
  if (!u) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/admin/users" className="text-label text-accent hover:underline">
          ← All users
        </Link>
        <SectionHeading as="h1" eyebrow="Admin · User" title={u.email || u.name || u.id.slice(0, 8)} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card padding="lg" className="flex flex-col gap-1">
          <h2 className="mb-2 font-serif text-h4 font-semibold text-text">Identity</h2>
          <Row label="Email" value={u.email || '—'} />
          <Row label="Name" value={u.name ?? '—'} />
          <Row label="Role" value={u.role === 'admin' ? <Badge tone="amber">admin</Badge> : u.role} />
          <Row label="User ID" value={<span className="font-mono text-micro">{u.id}</span>} />
          <Row label="Joined" value={u.createdAt.slice(0, 10)} />
        </Card>

        <Card padding="lg" className="flex flex-col gap-1">
          <h2 className="mb-2 font-serif text-h4 font-semibold text-text">Onboarding</h2>
          <Row label="Target class" value={u.targetClass ?? '—'} />
          <Row label="Focused paper" value={u.targetPaperCode ?? '—'} />
          <Row label="Exam date" value={u.examDate ?? '—'} />
          <Row label="Onboarded" value={u.onboardedAt ? u.onboardedAt.slice(0, 10) : 'No'} />
          <Row label="First lesson begun" value={u.firstLessonBegun ? 'Yes' : 'No'} />
        </Card>

        <Card padding="lg" className="flex flex-col gap-1">
          <h2 className="mb-2 font-serif text-h4 font-semibold text-text">Plan &amp; entitlements</h2>
          <Row
            label="Subscription"
            value={
              u.subscription
                ? `${u.subscription.tier} (${u.subscription.status})${u.subscription.paperCode ? ` · ${u.subscription.paperCode}` : ''}`
                : '—'
            }
          />
          {u.enrollments.length === 0 ? (
            <Row label="Enrollments" value="none" />
          ) : (
            u.enrollments.map((e, i) => (
              <Row
                key={i}
                label={`Enrollment ${i + 1}`}
                value={`${e.whole ? 'Whole class' : (e.paperCode ?? 'paper')} · ${e.source} · ${e.active ? 'active' : 'inactive'}${e.expiresAt ? ` · exp ${e.expiresAt.slice(0, 10)}` : ''}`}
              />
            ))
          )}
        </Card>

        <Card padding="lg" className="flex flex-col gap-1">
          <h2 className="mb-2 font-serif text-h4 font-semibold text-text">Progress</h2>
          <Row label="Objectives practiced" value={u.progress.objectivesPracticed} />
          <Row
            label="Avg mastery"
            value={u.progress.avgMastery == null ? '—' : `${u.progress.avgMastery}%`}
          />
        </Card>
      </div>

      <Card padding="lg" className="flex flex-col gap-3">
        <h2 className="font-serif text-h4 font-semibold text-text">Account actions</h2>
        <AccountActionsPanel
          userId={u.id}
          email={u.email}
          emailConfirmed={u.emailConfirmed}
          hasComp={u.hasComp}
          isSelf={me.id === u.id}
        />
      </Card>

      <Card padding="none" className="overflow-x-auto">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-serif text-h4 font-semibold text-text">
            Activity log{' '}
            <span className="text-label text-text-muted">({u.activity.length} most recent)</span>
          </h2>
        </div>
        <table className="w-full min-w-[640px] text-left text-body-sm">
          <thead className="border-b border-border text-label uppercase tracking-label text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-2.5">When</th>
              <th scope="col" className="px-4 py-2.5">Event</th>
              <th scope="col" className="px-4 py-2.5">Path</th>
              <th scope="col" className="px-4 py-2.5">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {u.activity.map((a, i) => (
              <tr key={i} className="align-top">
                <td className="whitespace-nowrap px-4 py-2 font-mono text-micro text-text-muted">
                  {a.at.replace('T', ' ').slice(0, 16)}
                </td>
                <td className="px-4 py-2 font-medium text-text">{a.event}</td>
                <td className="px-4 py-2 text-text-secondary">{a.path ?? '—'}</td>
                <td className="px-4 py-2 font-mono text-micro text-text-muted">
                  {Object.keys(a.props).length ? JSON.stringify(a.props).slice(0, 120) : '—'}
                </td>
              </tr>
            ))}
            {u.activity.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-text-muted">
                  No logged activity yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
