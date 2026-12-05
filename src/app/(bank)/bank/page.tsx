import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BANK_UPGRADE_CREDIT } from '@/contracts';
import { ChartRecorder } from '@/components/logsheet/chart-recorder';
import { loadBankConsole, type ConsoleSection } from '@/modules/bank/console';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Today · Question bank', robots: { index: false } };
export const dynamic = 'force-dynamic';

const n = (x: number) => x.toLocaleString('en-CA');

/**
 * TODAY — the bank console (docs/DESIGN_LOGSHEET.md). One reading (the recorder),
 * one next set (the only heavy button), then the paper as a ledger. The Academy
 * appears only when a section has stopped moving, which is the honest moment.
 */
export default async function BankTodayPage({
  searchParams,
}: {
  searchParams?: { checkout?: string };
}) {
  const c = await loadBankConsole();
  const toGo = Math.max(0, c.passMark - c.readiness);
  const above = c.readiness >= c.passMark;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 lg:px-8 lg:py-10">
      {searchParams?.checkout === 'success' && (
        <div role="status" className="mb-6 flex items-center gap-3 border border-ls-ink bg-ls-mark px-4 py-3 text-[15px] font-semibold">
          You&apos;re in. The whole bank for your paper is open. Start with the set below.
        </div>
      )}

      <div className="grid gap-px border border-ls-ink bg-ls-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* READING */}
        <section aria-labelledby="reading-h" className="on-night flex flex-col bg-ls-night p-5 text-ls-paper sm:p-7">
          <div className="flex items-baseline justify-between">
            <h1 id="reading-h" className="plate text-ls-dim">
              Readiness{c.paperCode ? ` · ${c.paperCode}` : ''}
            </h1>
            <span className="readout text-[12px] text-ls-dim">
              {c.daysToExam != null && c.daysToExam >= 0 ? `exam in ${c.daysToExam} days` : 'last 7 days'}
            </span>
          </div>
          <div className="flex justify-center py-5">
            <ChartRecorder
              values={c.week.map((w) => w.score)}
              slots={7}
              slotLabels={c.week.map((w) => w.label).concat(Array(7).fill('')).slice(0, 7)}
              size={340}
              tone="night"
              label={`Readiness ${c.readiness} against a pass mark of ${c.passMark}, over the last ${c.week.length} days.`}
            />
          </div>
          <p className="flex items-baseline gap-3">
            <span className="readout text-[64px] font-bold leading-none">{c.readiness}</span>
            <span className="readout text-[14px] text-ls-dim">
              / pass {c.passMark} · {above ? 'above the line' : `${toGo} to go`}
            </span>
          </p>
          <p className="mt-3 text-[14px] leading-relaxed text-ls-dim">
            Your predicted mark, weighted like the real paper. Right answers on questions you saw in the
            last month count for a quarter, so this number is hard to fool.
          </p>
        </section>

        {/* NEXT + LEDGER */}
        <div className="flex flex-col gap-px bg-ls-ink">
          <section aria-labelledby="next-h" className="bg-ls-paper p-5 sm:p-7">
            <p className="plate text-ls-graphite">
              {c.next.kind === 'review' ? 'Due now' : 'Next set'}
            </p>
            <h2 id="next-h" className="w-semi mt-3 text-[28px] font-bold leading-[1.08] sm:text-[34px]">
              {c.next.title}
            </h2>
            <p className="mt-2 max-w-[60ch] text-[16px] leading-relaxed text-ls-graphite">{c.next.detail}</p>
            <Link
              href={c.next.href}
              className="group mt-6 inline-flex h-14 w-full items-center justify-between gap-4 bg-ls-ink px-6 text-[17px] font-semibold text-ls-paper shadow-[4px_4px_0_0_rgb(var(--ls-mark))] transition-transform hover:-translate-x-px hover:-translate-y-px sm:w-auto sm:justify-start"
            >
              Start the set
              <ArrowRight aria-hidden className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </section>

          <section aria-labelledby="stock-h" className="grid grid-cols-3 gap-px bg-ls-ink">
            <h2 id="stock-h" className="sr-only">Your bank</h2>
            <Stat label="Fresh" value={n(c.totals.fresh)} sub="never seen" mark />
            <Stat label="Seen" value={n(c.totals.seen)} sub={`of ${n(c.totals.questions)}`} />
            <Stat
              label="Review"
              value={n(c.totals.due)}
              sub="due today"
              href={c.totals.due > 0 ? '/bank/review' : undefined}
            />
          </section>

          <section aria-labelledby="mock-h" className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-3 bg-ls-paper p-5 sm:px-7">
            <div className="min-w-0 flex-1">
              <h2 id="mock-h" className="plate text-ls-graphite">Mock exam</h2>
              <p className="mt-2 text-[16px]">
                100 questions, timed, weighted like the real paper. Built from questions you haven&apos;t
                seen, starting with the ones held back for you.
              </p>
              <p className="readout mt-1 text-[13px] text-ls-graphite">
                {c.mock.best != null ? `best ${c.mock.best}% · ` : ''}
                {c.mock.qualifying}/{c.mock.required} mocks at 85%+
              </p>
            </div>
            <Link
              href="/bank/mock"
              className="inline-flex h-12 items-center gap-2 border-[1.5px] border-ls-ink px-5 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper"
            >
              Sit a mock <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </section>
        </div>
      </div>

      {/* THE PAPER, AS A LEDGER */}
      <section aria-labelledby="ledger-h" className="mt-10">
        <div className="flex items-baseline justify-between border-b-2 border-ls-ink pb-3">
          <h2 id="ledger-h" className="plate">Your paper, by section</h2>
          <p className="plate hidden text-ls-graphite sm:block">Seen · Mastery</p>
        </div>
        <ul>
          {c.sections.map((s) => (
            <LedgerRow key={s.id} s={s} passMark={c.passMark} />
          ))}
        </ul>
        {c.sections.length === 0 && (
          <p className="py-6 text-[16px] text-ls-graphite">
            Your paper&apos;s sections appear here after your first set.
          </p>
        )}
      </section>

      {/* THE HONEST UPGRADE */}
      <section aria-labelledby="academy-h" className="mt-10 grid gap-6 border border-ls-ink bg-ls-paper p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="plate text-ls-graphite">Academy</p>
          <h2 id="academy-h" className="w-semi mt-2 text-[24px] font-bold leading-tight">
            {c.stuck
              ? `${c.stuck.title} is sitting at ${c.stuck.mastery}% after ${n(c.stuck.seen)} questions.`
              : 'When a section stops moving, it needs teaching, not more questions.'}
          </h2>
          <p className="mt-2 max-w-[64ch] text-[16px] leading-relaxed text-ls-graphite">
            The Academy teaches your paper from first principles with a tutor on your weak spots. Your last{' '}
            {BANK_UPGRADE_CREDIT.WINDOW_DAYS} days of bank payments come off the price, up to $
            {BANK_UPGRADE_CREDIT.CAP_CAD}.
          </p>
        </div>
        <Link
          href="/upgrade"
          className="inline-flex h-12 items-center gap-2 justify-self-start bg-ls-mark px-5 text-[15px] font-semibold text-ls-ink hover:brightness-95"
        >
          See what the Academy adds <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}

function Stat({ label, value, sub, mark, href }: { label: string; value: string; sub: string; mark?: boolean; href?: string }) {
  const body = (
    <>
      <span className="plate text-ls-graphite">{label}</span>
      <span className="readout mt-2 text-[26px] font-bold leading-none sm:text-[32px]">
        {mark ? <span className="mark">{value}</span> : value}
      </span>
      <span className="mt-1 text-[13px] text-ls-graphite">{sub}</span>
    </>
  );
  const cls = 'flex flex-col bg-ls-paper p-4 sm:p-5';
  return href ? (
    <Link href={href} className={cn(cls, 'hover:bg-ls-sheet')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function LedgerRow({ s, passMark }: { s: ConsoleSection; passMark: number }) {
  const pct = s.questions > 0 ? (s.seen / s.questions) * 100 : 0;
  const low = s.mastery != null && s.mastery < passMark;
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-b border-ls-rule py-4 sm:grid-cols-[1fr_220px_110px_70px]">
      <span className="text-[16px] font-medium">{s.title}</span>
      <span className="relative hidden h-2 bg-ls-rule sm:block" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 bg-ls-ink" style={{ width: `${pct}%` }} />
      </span>
      <span className="readout hidden text-right text-[13px] text-ls-graphite sm:block">
        {n(s.seen)}/{n(s.questions)}
      </span>
      <span className={cn('readout text-right text-[15px] font-semibold', low ? 'text-ls-pen' : 'text-ls-ink')}>
        {s.mastery == null ? '—' : `${s.mastery}%`}
      </span>
    </li>
  );
}
