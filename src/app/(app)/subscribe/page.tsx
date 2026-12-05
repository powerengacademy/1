import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser, getProfile } from '@/modules/auth';
import { createClient } from '@/lib/supabase/server';
import { PAPER_META, PRICES_CAD, type PaperCode } from '@/contracts';
import { PracticePaperPicker, type BankCadence } from './practice-paper-picker';

export const metadata: Metadata = {
  title: 'Question Bank',
  robots: { index: false, follow: false },
};

// Per-user (resolves the focused paper + current subscription) — never prerender.
export const dynamic = 'force-dynamic';

/**
 * Question Bank entry. Every bank CTA (pricing, upgrade, the quote widget) lands
 * here: pick a paper and a cadence (?plan=monthly|season), then checkout carries
 * the paper so the subscription is scoped to it. An existing bank subscriber
 * gets SWITCH mode instead: moving to another paper is free and immediate
 * (switchPracticePaper), no checkout.
 */
export default async function SubscribePage({
  searchParams,
}: {
  searchParams?: { plan?: string };
}) {
  const user = await requireUser('/subscribe');
  const supabase = createClient();

  const { data: practiceSub } = await supabase
    .from('subscriptions')
    .select('paper_id')
    .eq('user_id', user.id)
    .eq('tier', 'practice')
    .in('status', ['active', 'trialing', 'past_due'])
    .maybeSingle();
  const isSwitch = Boolean(practiceSub);
  const currentPaperId = (practiceSub as { paper_id: string | null } | null)?.paper_id ?? null;

  const profile = await getProfile();
  const codeFor = async (paperId: string | null | undefined): Promise<PaperCode | null> => {
    if (!paperId) return null;
    const { data } = await supabase.from('papers').select('code').eq('id', paperId).maybeSingle();
    const code = (data as { code: string } | null)?.code;
    return code && code in PAPER_META ? (code as PaperCode) : null;
  };

  const currentPaper = isSwitch ? await codeFor(currentPaperId) : null;
  // Fresh purchase: pre-select the paper they're focused on. Switch: start blank so
  // they pick a DIFFERENT paper.
  const defaultPaper = isSwitch ? null : await codeFor(profile?.targetPaper);
  const cadence: BankCadence = searchParams?.plan === 'season' ? 'season' : 'monthly';

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="font-serif text-[32px] font-bold leading-[1.05] text-text sm:text-[40px]">
          {isSwitch ? 'Switch your bank to another paper' : 'Which paper are you writing?'}
        </h1>
        <p className="max-w-[60ch] text-[16px] leading-relaxed text-text-secondary">
          {isSwitch
            ? `Free, and it happens right away. Your subscription and billing date stay the same. Progress on ${currentPaper ?? 'your current paper'} stays saved if you come back to it.`
            : `The Question Bank covers one paper at a time: every verified question, timed mocks, and your readiness number. When you move on to the next paper, switching is free.`}
        </p>
      </div>
      <PracticePaperPicker
        defaultPaper={defaultPaper}
        currentPaper={currentPaper}
        mode={isSwitch ? 'switch' : 'subscribe'}
        defaultCadence={cadence}
      />
      {!isSwitch && (
        <p className="text-[14px] text-text-muted">
          ${PRICES_CAD.PRACTICE_MONTHLY}/month or ${PRICES_CAD.PRACTICE_QUARTERLY} per 3 months, CAD. Cancel
          from your account. Guided lessons and the tutor are in the{' '}
          <Link href="/upgrade" className="text-accent underline underline-offset-2">
            Academy
          </Link>
          .
        </p>
      )}
    </div>
  );
}
