import 'katex/dist/katex.min.css';
import '@/styles/logsheet.css';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SkipLink } from '@/components/shell';
import { SecurityHold } from '@/components/shell/security-hold';
import { LsMark } from '@/components/logsheet/ls-link';
import { BankBottomNav, BankTopNav, type BankNavItem } from '@/components/logsheet/bank/bank-nav';
import { LS_ROOT } from '@/lib/fonts/logsheet';
import { isSupabaseConfigured } from '@/lib/env';
import { hasActiveHold } from '@/lib/security/account-integrity';
import { createClient } from '@/lib/supabase/server';
import { getUser } from '@/modules/auth';
import { loadEntitlementSet } from '@/modules/payments/data';
import { hasAnyAccess } from '@/modules/payments/access-resolver';

/**
 * THE BANK — the signed-in home of Question Bank subscribers (docs/DESIGN_LOGSHEET.md).
 * A different building from the paper platform: one dark instrument bar, four
 * destinations, and the console. Paper/Academy learners keep the (app) platform.
 *
 * Gates mirror (app)/layout: auth → account-integrity hold → any access (else the
 * subscribe page).
 */
export default async function BankLayout({ children }: { children: React.ReactNode }) {
  let paperCode: string | null = null;
  let due = 0;

  if (isSupabaseConfigured) {
    const user = await getUser();
    if (!user) redirect('/login?next=/bank');
    if (await hasActiveHold(user.id)) return <SecurityHold />;

    const set = await loadEntitlementSet();
    if (!hasAnyAccess(set)) redirect('/subscribe?plan=monthly');

    const supabase = createClient();
    const today = new Date().toISOString().slice(0, 10);
    const [paper, dueRes] = await Promise.all([
      set.practiceScope?.paperId
        ? supabase.from('papers').select('code').eq('id', set.practiceScope.paperId).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from('srs_cards')
        .select('question_id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .lte('due_date', today),
    ]);
    paperCode = (paper.data as { code: string } | null)?.code ?? null;
    due = dueRes.count ?? 0;
  }

  const items: BankNavItem[] = [
    { href: '/bank', label: 'Today' },
    { href: '/bank/practice', label: 'Practice' },
    { href: '/bank/review', label: 'Review', count: due || undefined },
    { href: '/bank/mock', label: 'Mock' },
  ];

  return (
    <div className={`${LS_ROOT} flex min-h-dvh flex-col bg-ls-sheet`}>
      <SkipLink />
      <header className="on-night sticky top-0 z-40 border-b border-ls-ink bg-ls-night text-ls-paper">
        <div className="mx-auto flex h-14 max-w-[1320px] items-stretch gap-4 px-4 lg:px-8">
          <Link href="/bank" className="flex items-center gap-2.5" aria-label="Question bank, today">
            <LsMark night className="h-6 w-6 text-ls-paper" />
            <span className="plate hidden text-[11px] text-ls-dim sm:inline">Question bank</span>
          </Link>
          {paperCode && (
            <Link
              href="/subscribe"
              title="Switch paper (free)"
              className="my-auto flex items-center gap-2 border border-ls-night-rule px-2 py-1.5 hover:border-ls-mark"
            >
              <span className="plate bg-ls-mark px-1.5 py-1 text-ls-ink">{paperCode}</span>
              <span className="text-[12px] text-ls-dim">switch</span>
            </Link>
          )}
          <div className="ml-2 flex">
            <BankTopNav items={items} />
          </div>
          <div className="ml-auto flex items-center gap-5">
            <Link href="/courses" className="hidden text-[14px] font-medium text-ls-mark hover:underline lg:inline">
              Academy
            </Link>
            <Link href="/account" className="text-[14px] text-ls-dim hover:text-ls-paper">
              Account
            </Link>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 pb-24 outline-none md:pb-0">
        {children}
      </main>
      <BankBottomNav items={items} />
    </div>
  );
}
