import type { Metadata } from 'next';
import { SectionHeading } from '@/components/ui';
import { requireUser, getProfile } from '@/modules/auth';
import { createClient } from '@/lib/supabase/server';
import { PAPER_META, PRICES_CAD, type PaperCode } from '@/contracts';
import { PracticePaperPicker } from './practice-paper-picker';

export const metadata: Metadata = {
  title: 'Practice subscription',
  robots: { index: false, follow: false },
};

// Per-user (resolves the focused paper) — never prerender.
export const dynamic = 'force-dynamic';

/**
 * Per-paper Practice subscription entry. Every Practice CTA (pricing / upgrade) routes
 * here: pick a paper, then checkout carries it so the subscription is scoped. Pre-selects
 * the learner's focused paper when they already have one.
 */
export default async function SubscribePage() {
  const user = await requireUser('/subscribe');
  const supabase = createClient();

  // Already a Practice subscriber? Then this is a paper SWITCH ($49 one-time), not a new
  // subscription. The picker + checkout adjust accordingly.
  const { data: practiceSub } = await supabase
    .from('subscriptions')
    .select('paper_id')
    .eq('user_id', user.id)
    .eq('tier', 'practice')
    .in('status', ['active', 'trialing', 'past_due'])
    .maybeSingle();
  const isSwitch = Boolean(practiceSub);

  const profile = await getProfile();
  // Fresh subscribe: pre-select their focused paper. Switch: start blank so they pick a
  // DIFFERENT paper (switching to the same one is a pointless charge).
  let defaultPaper: PaperCode | null = null;
  if (!isSwitch && profile?.targetPaper) {
    const { data } = await supabase
      .from('papers')
      .select('code')
      .eq('id', profile.targetPaper)
      .maybeSingle();
    const code = (data as { code: string } | null)?.code;
    if (code && code in PAPER_META) defaultPaper = code as PaperCode;
  }

  return (
    <div className="flex flex-col gap-8">
      <SectionHeading
        as="h1"
        eyebrow={isSwitch ? 'Switch paper' : 'Practice subscription'}
        title={isSwitch ? 'Switch to a different paper' : 'Choose your paper'}
        sub={
          isSwitch
            ? `Move your Practice subscription to a different paper for a one-time $${PRICES_CAD.PRACTICE_PAPER_SWITCH}. The new paper unlocks its question bank, practice, mock simulator, and first lesson.`
            : `The Practice Subscription is per paper — the full question bank, unlimited practice exams, the exam simulator, and your first free lesson, all scoped to the paper you pick. Switch papers later for $${PRICES_CAD.PRACTICE_PAPER_SWITCH}.`
        }
      />
      <PracticePaperPicker defaultPaper={defaultPaper} mode={isSwitch ? 'switch' : 'subscribe'} />
      <p className="text-label uppercase tracking-label text-text-muted">
        {isSwitch
          ? `$${PRICES_CAD.PRACTICE_PAPER_SWITCH} one-time · your subscription continues`
          : `$${PRICES_CAD.PRACTICE_MONTHLY}/month · cancel anytime · no guided lessons or tutor`}
      </p>
    </div>
  );
}
