import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Callout, Card, SectionHeading } from '@/components/ui';
import { getProfile } from '@/modules/auth';
import { loadAdminUserList } from '@/modules/admin/users';
import { isAdminConfigured } from '@/lib/supabase/admin';

export const metadata: Metadata = {
  title: 'Admin · Users',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/** Admin user-accounts list. Hard-gated on role === 'admin' (the data loader reads ALL
 *  users via the service role). Search by email/name; each row links to the full detail. */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const profile = await getProfile();
  if (profile?.role !== 'admin') notFound();

  const q = typeof searchParams?.q === 'string' ? searchParams.q : '';
  const configured = isAdminConfigured();
  const users = await loadAdminUserList(q);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="User accounts"
        sub={`${users.length} account${users.length === 1 ? '' : 's'}${q ? ` matching “${q}”` : ''} · every user’s details + activity log`}
      />
      <form className="flex gap-2" action="/admin/users">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search email or name…"
          aria-label="Search users"
          className="h-11 w-full max-w-sm rounded-lg border border-border bg-surface-1 px-3 text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <button className="h-11 rounded-lg bg-accent px-4 text-body font-medium text-text-on-accent transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg">
          Search
        </button>
      </form>

      {!configured && (
        <Callout tone="amber" role="status">
          The service role is not configured here, so this list reads empty (not a real zero). Set{' '}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> to load live accounts.
        </Callout>
      )}

      <Card padding="none" className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-body-sm">
          <thead className="border-b border-border text-label uppercase tracking-label text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Email</th>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Plan</th>
              <th scope="col" className="px-4 py-3">Class</th>
              <th scope="col" className="px-4 py-3">Onboarded</th>
              <th scope="col" className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-surface-2">
                <td className="px-4 py-2.5">
                  <Link href={`/admin/users/${u.id}`} className="text-accent hover:underline">
                    {u.email || u.id.slice(0, 8)}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-text-secondary">{u.name ?? '—'}</td>
                <td className="px-4 py-2.5 text-text-secondary">{u.plan}</td>
                <td className="px-4 py-2.5 text-text-secondary">{u.targetClass ?? '—'}</td>
                <td className="px-4 py-2.5 text-text-secondary">{u.onboarded ? 'Yes' : 'No'}</td>
                <td className="px-4 py-2.5 text-text-muted">
                  {u.createdAt.slice(0, 10)}
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-text-muted">
                  No accounts{q ? ' match that search' : ' yet'}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
