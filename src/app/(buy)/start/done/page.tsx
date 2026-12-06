import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getUser } from '@/modules/auth';
import { loadEntitlementSet } from '@/modules/payments/data';
import { hasAnyAccess } from '@/modules/payments/access-resolver';
import { AwaitAccess } from '@/components/logsheet/buy/await-access';

export const metadata: Metadata = { title: 'Finishing up', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Stripe's success URL for bank purchases. Stripe can redirect before its webhook
 * has written the subscription, so this page waits (re-checking every couple of
 * seconds) and opens the bank the moment access exists.
 */
export default async function StartDonePage() {
  const user = await getUser();
  if (!user) redirect('/login?next=/bank');
  if (hasAnyAccess(await loadEntitlementSet())) redirect('/bank?checkout=success');
  return <AwaitAccess />;
}
