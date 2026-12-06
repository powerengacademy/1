import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PAPER_CODES, PAPER_META } from '@/contracts';
import { getProfile, getUser } from '@/modules/auth';
import { getBankStats } from '@/modules/marketing/bank-stats';
import { loadEntitlementSet } from '@/modules/payments/data';
import { hasAnyAccess } from '@/modules/payments/access-resolver';
import { isSupabaseConfigured } from '@/lib/env';
import { StartFlow, type StartPaper } from '@/components/logsheet/buy/start-flow';

export const metadata: Metadata = {
  title: 'Get the question bank',
  description: 'Pick your paper, make an account, pay. You are practising in under a minute.',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/**
 * /start — THE BUY PATH. Paper, plan, account, payment, on one screen. Every
 * "Get the bank" button lands here. Signed-in visitors skip the account fields;
 * anyone who already has the bank goes straight to it.
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams?: { plan?: string; paper?: string; checkout?: string };
}) {
  const user = isSupabaseConfigured ? await getUser() : null;
  if (user && hasAnyAccess(await loadEntitlementSet())) {
    return (
      <div className="mx-auto max-w-[640px] px-5 py-20">
        <p className="plate text-ls-graphite">Question bank</p>
        <h1 className="w-semi mt-3 text-[32px] font-bold leading-tight">You already have access.</h1>
        <p className="mt-3 text-[17px] text-ls-graphite">
          Your questions are waiting. To practise a different paper, switch it from inside the bank, free.
        </p>
        <Link
          href="/bank"
          className="mt-8 inline-flex h-14 items-center gap-3 bg-ls-ink px-6 text-[17px] font-semibold text-ls-paper shadow-[3px_3px_0_0_rgb(var(--ls-mark))]"
        >
          Open the bank <ArrowRight aria-hidden className="h-5 w-5" />
        </Link>
      </div>
    );
  }

  const [stats, profile] = await Promise.all([getBankStats(), user ? getProfile() : Promise.resolve(null)]);
  const papers: StartPaper[] = PAPER_CODES.map((code) => ({
    code,
    classLevel: PAPER_META[code].classLevel,
    subject: PAPER_META[code].subject,
    questions: stats?.papers.find((p) => p.code === code)?.questions ?? null,
  }));
  const requested = (PAPER_CODES as readonly string[]).includes(searchParams?.paper ?? '')
    ? (searchParams!.paper as StartPaper['code'])
    : null;
  const fromClass = profile?.targetClass ? papers.find((p) => p.classLevel === profile.targetClass)?.code : null;

  return (
    <StartFlow
      papers={papers}
      initialPaper={requested ?? fromClass ?? null}
      initialPlan={searchParams?.plan === 'season' ? 'season' : 'monthly'}
      signedIn={Boolean(user)}
      cancelled={searchParams?.checkout === 'cancelled'}
    />
  );
}
