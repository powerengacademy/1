import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { PAPER_CODES, PAPER_META, type PaperCode } from '@/contracts';
import { getProfile, getUser } from '@/modules/auth';
import { signOut } from '@/modules/auth/actions';
import { getBillingStatus, type BillingSummary } from '@/modules/payments/portal';
import { loadEntitlementSet } from '@/modules/payments/data';
import { createClient } from '@/lib/supabase/server';
import { LEGAL } from '@/modules/marketing/legal';
import { ExamDateForm } from '@/components/logsheet/bank/exam-date-form';
import { ManageBillingButton, PaperSwitcher } from '@/components/logsheet/bank/account-controls';
import { PasswordForm } from '@/components/logsheet/bank/password-form';

export const metadata: Metadata = { title: 'Account', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

/** One honest sentence about where the plan stands. */
function planLine(s: BillingSummary): { text: string; warn?: boolean } {
  const end = s.currentPeriodEnd ? longDate(s.currentPeriodEnd) : null;
  if (s.status === 'past_due') return { text: 'Your last payment failed. Update your card to keep access.', warn: true };
  if (s.status === 'canceled') return { text: 'Cancelled. Your access has ended.', warn: true };
  if (s.cancelAtPeriodEnd) return { text: end ? `Cancelled. You keep access until ${end}.` : 'Cancelled at the end of this period.' };
  if (s.interval === 'one_time') return { text: end ? `Paid once. Access until ${end}.` : 'Paid once.' };
  return { text: end ? `Renews on ${end}.` : 'Active.' };
}

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4 border-t border-ls-ink py-8 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
      <h2 id={id} className="plate pt-1 text-ls-graphite">
        {title}
      </h2>
      <div>{children}</div>
    </section>
  );
}

/**
 * /bank/account — the bank subscriber's account, inside the bank: plan + renewal,
 * billing/cancel (Stripe's portal), the paper (free switch), exam date, password,
 * sign out. Academy members also get a link to their full academy account.
 */
export default async function BankAccountPage({ searchParams }: { searchParams?: { password?: string } }) {
  const user = await getUser();
  if (!user) redirect('/login?next=/bank/account');
  const [profile, billing, set] = await Promise.all([getProfile(), getBillingStatus(), loadEntitlementSet()]);

  let currentPaper: PaperCode | null = null;
  const paperId = set.practiceScope?.paperId ?? profile?.targetPaper ?? null;
  if (paperId) {
    const { data } = await createClient().from('papers').select('code').eq('id', paperId).maybeSingle();
    const code = (data as { code: string } | null)?.code;
    if (code && (PAPER_CODES as readonly string[]).includes(code)) currentPaper = code as PaperCode;
  }
  const isBank = set.tier === 'practice';
  const s = billing.summary;
  const line = s ? planLine(s) : null;

  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-24 pt-8 lg:px-8 lg:pt-12">
      <p className="plate text-ls-graphite">Account</p>
      <h1 className="w-semi mt-3 break-all text-[22px] font-bold leading-tight sm:text-[32px]">{user.email}</h1>
      {searchParams?.password === 'changed' && (
        <p role="status" className="mt-4 border border-ls-ink bg-ls-mark px-4 py-3 text-[15px] font-semibold">
          Password changed.
        </p>
      )}

      <div className="mt-8">
        <Block id="plan-h" title="Your plan">
          {s ? (
            <>
              <p className="text-[20px] font-semibold">
                {s.planName}
                {s.priceCad != null && (
                  <span className="readout ml-3 text-[15px] font-normal text-ls-graphite">
                    ${s.priceCad}
                    {s.interval === 'month' ? ' / month' : s.interval === 'quarter' ? ' / 3 months' : ''}
                  </span>
                )}
              </p>
              <p className={line?.warn ? 'mt-1 text-[16px] text-ls-pen' : 'mt-1 text-[16px]'}>{line?.text}</p>
              {billing.hasCustomer && billing.configured && (
                <div className="mt-5">
                  <ManageBillingButton label={s.cancelAtPeriodEnd ? 'Resume or manage billing' : 'Manage billing or cancel'} />
                  <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed text-ls-graphite">
                    Change your card, see invoices, or cancel on Stripe&apos;s secure page. If you cancel, you keep
                    access until the end of the period you&apos;ve paid for, and nothing more is charged.
                  </p>
                </div>
              )}
              {!(billing.hasCustomer && billing.configured) && (
                <p className="mt-4 max-w-[60ch] text-[14px] leading-relaxed text-ls-graphite">
                  To change or cancel this plan, write to{' '}
                  <a href={`mailto:${LEGAL.contactEmail}`} className="underline underline-offset-2">
                    {LEGAL.contactEmail}
                  </a>{' '}
                  and we&apos;ll do it for you.
                </p>
              )}
            </>
          ) : (
            <p className="text-[16px]">
              No paid plan on this account.{' '}
              <Link href="/start" className="font-semibold underline underline-offset-2">
                Get the bank
              </Link>
            </p>
          )}
          {!isBank && set.tier !== 'free' && (
            <p className="mt-5 text-[15px]">
              Your plan includes the full academy.{' '}
              <Link href="/account" className="font-semibold underline underline-offset-2">
                Academy account and courses <ArrowRight aria-hidden className="inline h-4 w-4" />
              </Link>
            </p>
          )}
        </Block>

        <Block id="paper-h" title="Your paper">
          {isBank ? (
            <>
              <p className="mb-4 max-w-[60ch] text-[15px] text-ls-graphite">
                Your plan covers one paper at a time. Switching is free, and your progress on every paper is kept
                for when you come back to it.
              </p>
              <PaperSwitcher
                current={currentPaper}
                papers={PAPER_CODES.map((code) => ({
                  code,
                  subject: PAPER_META[code].subject,
                  classLevel: PAPER_META[code].classLevel,
                }))}
              />
            </>
          ) : (
            <p className="text-[16px]">
              {currentPaper ? `Paper ${currentPaper}: ${PAPER_META[currentPaper].subject}.` : 'No paper chosen yet.'}{' '}
              <Link href="/account" className="font-semibold underline underline-offset-2">
                Change it on your academy account
              </Link>
            </p>
          )}
        </Block>

        <Block id="exam-h" title="Exam date">
          <ExamDateForm defaultValue={profile?.examDate ?? null} label="When you write" />
          <p className="mt-3 text-[14px] text-ls-graphite">Sets your countdown and daily pace on Today.</p>
        </Block>

        <Block id="pw-h" title="Password">
          <PasswordForm />
        </Block>

        <Block id="help-h" title="Help">
          <p className="text-[16px]">
            Something wrong with a question, a charge, or your access? Write to{' '}
            <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-2">
              {LEGAL.contactEmail}
            </a>
            .
          </p>
          <p className="mt-2 text-[14px] text-ls-graphite">
            <Link href="/terms" className="underline underline-offset-2">
              Terms
            </Link>
            {' · '}
            <Link href="/privacy" className="underline underline-offset-2">
              Privacy
            </Link>
          </p>
        </Block>

        <div className="border-t border-ls-ink pt-8">
          <form action={signOut}>
            <button type="submit" className="text-[15px] font-semibold underline underline-offset-4 hover:text-ls-pen">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
