import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BANK_UPGRADE_CREDIT } from '@/contracts';
import { ChartRecorder } from '@/components/logsheet/chart-recorder';
import { ExamDateForm } from '@/components/logsheet/bank/exam-date-form';
import { loadBankToday, type TodaySection } from '@/modules/bank/console';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Today · Question bank', robots: { index: false } };
export const dynamic = 'force-dynamic';

const n = (x: number) => x.toLocaleString('en-CA');
const short = (t: string) => t.replace(/^[A-Z0-9]+\.\s*/, '');

/**
 * TODAY (docs/DESIGN_LOGSHEET.md). The reading, the one thing to do now, the paper
 * as a ledger. The Academy shows up only when a section has stopped moving.
 */
export default async function BankTodayPage({ searchParams }: { searchParams?: { checkout?: string } }) {
  const t = await loadBankToday();
  if (!t) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-16">
        <p className="plate text-ls-graphite">Question bank</p>
        <h1 className="w-semi mt-3 text-[28px] font-bold">Your paper&apos;s bank isn&apos;t available right now.</h1>
        <p className="mt-2 text-[16px] text-ls-graphite">This is usually brief. Try again in a minute.</p>
      </div>
    );
  }
  const r = t.reading;
  const firstSlot = t.trace.findIndex((p) => p.point !== null);
  const traceValues = firstSlot >= 0 ? t.trace.slice(firstSlot).map((p) => p.point ?? 0) : [];
  const moved = r.point !== null && t.before !== null ? r.point - t.before : null;
  const coveragePct = Math.round(r.coverage * 100);
  const p = t.primary;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 lg:px-8 lg:py-10">
      {searchParams?.checkout === 'success' && (
        <div role="status" className="mb-6 border border-ls-ink bg-ls-mark px-4 py-3 text-[15px] font-semibold">
          You&apos;re in. Every question for Paper {t.paperCode} is open. Start with your first reading.
        </div>
      )}

      <div className="grid gap-px border border-ls-ink bg-ls-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* THE READING */}
        <section aria-labelledby="reading-h" className="on-night flex flex-col bg-ls-night p-5 text-ls-paper sm:p-7">
          <div className="flex items-baseline justify-between gap-4">
            <h1 id="reading-h" className="plate text-ls-dim">
              Predicted mark · Paper {t.paperCode}
            </h1>
            <span className="readout text-[12px] text-ls-dim">
              {t.daysToExam != null && t.daysToExam >= 0 ? `exam in ${t.daysToExam} days` : 'last 7 days'}
            </span>
          </div>
          <div className="flex justify-center py-5">
            <ChartRecorder
              values={traceValues}
              startSlot={Math.max(0, firstSlot)}
              slots={7}
              slotLabels={t.trace.map((x) => x.label)}
              size={340}
              tone="night"
              passMark={t.passMark}
              band={r.measured && r.low !== null && r.high !== null ? [r.low, r.high] : null}
              label={
                r.measured
                  ? `Predicted mark ${r.point}, likely between ${r.low} and ${r.high}, against a pass mark of ${t.passMark}.`
                  : `No reading yet. The pass mark is ${t.passMark}.`
              }
            />
          </div>
          {r.measured ? (
            <>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="readout text-[64px] font-bold leading-none">{r.point}</span>
                <span className="readout text-[14px] text-ls-dim">
                  likely {r.low} to {r.high} · pass {t.passMark}
                </span>
              </p>
              <p className="readout mt-2 text-[13px] text-ls-dim">
                {coveragePct}% of the paper measured
                {moved !== null && moved !== 0 && (
                  <span className={moved > 0 ? 'text-ls-mark' : 'text-[rgb(255_120_110)]'}>
                    {' '}
                    · {moved > 0 ? '+' : ''}
                    {moved} today
                  </span>
                )}
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-ls-dim">
                Your chance on questions you haven&apos;t seen, weighted like the real paper. Repeats count for
                less, and the range narrows as more of the paper is measured.
              </p>
            </>
          ) : (
            <>
              <p className="w-cond text-[44px] font-extrabold uppercase leading-none">No reading yet</p>
              <p className="mt-3 text-[14px] leading-relaxed text-ls-dim">
                Your first reading gives you a predicted mark for the real paper, with an honest range, in
                about 30 minutes.
              </p>
            </>
          )}
        </section>

        <div className="flex flex-col gap-px bg-ls-ink">
          {/* THE ONE THING TO DO NOW */}
          <section aria-labelledby="next-h" className="bg-ls-paper p-5 sm:p-7">
            <p className="plate text-ls-graphite">
              {p.kind === 'first' ? 'Start here' : p.kind === 'done' ? 'Today' : 'Next'}
            </p>
            <h2 id="next-h" className="w-semi mt-3 text-[28px] font-bold leading-[1.08] sm:text-[34px]">
              {p.title}
            </h2>
            <p className="mt-2 max-w-[60ch] text-[16px] leading-relaxed text-ls-graphite">{p.detail}</p>
            {p.kind !== 'first' && (
              <div className="mt-4 max-w-[420px]" aria-hidden="true">
                <div className="flex h-2 bg-ls-rule">
                  <span
                    className="bg-ls-ink"
                    style={{ width: `${Math.min(100, (t.today.answered / t.today.target) * 100)}%` }}
                  />
                </div>
                <p className="readout mt-1.5 text-[12px] text-ls-graphite">
                  {Math.min(t.today.answered, t.today.target)}/{t.today.target} today
                </p>
              </div>
            )}
            {p.kind === 'done' ? (
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <p className="text-[16px] font-medium">
                  {moved !== null && moved > 0
                    ? `Your reading moved ${moved > 0 ? '+' : ''}${moved}. Come back tomorrow.`
                    : 'Come back tomorrow: spaced practice beats one long session.'}
                </p>
                <Link href={p.href} className="text-[15px] font-semibold underline decoration-ls-ink/40 underline-offset-4 hover:decoration-ls-ink">
                  One more set
                </Link>
              </div>
            ) : (
              <Link
                href={p.href}
                className="group mt-6 inline-flex h-14 w-full items-center justify-between gap-4 bg-ls-ink px-6 text-[17px] font-semibold text-ls-paper shadow-[4px_4px_0_0_rgb(var(--ls-mark))] transition-transform hover:-translate-x-px hover:-translate-y-px sm:w-auto sm:justify-start"
              >
                {p.kind === 'first' ? 'Start the first reading' : t.today.answered > 0 ? 'Keep going' : 'Start the set'}
                <span className="readout text-[12px] font-normal text-ls-mark">~{p.minutes} min</span>
                <ArrowRight aria-hidden className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </section>

          <section aria-label="Exam date" className="bg-ls-paper px-5 py-4 sm:px-7">
            {t.examDate ? (
              <p className="text-[15px]">
                <span className="readout font-semibold">
                  {t.daysToExam != null && t.daysToExam >= 0 ? `${t.daysToExam} days to your exam` : 'Exam date passed'}
                </span>
                {t.pacePerDay != null && (
                  <span className="text-ls-graphite">
                    {' '}
                    · {n(t.pacePerDay)} fresh questions a day sees every one before then
                  </span>
                )}
              </p>
            ) : (
              <ExamDateForm />
            )}
          </section>

          <section aria-labelledby="stock-h" className="grid grid-cols-3 gap-px bg-ls-ink">
            <h2 id="stock-h" className="sr-only">Your bank</h2>
            <Stat label="Fresh" value={n(t.totals.fresh)} sub="never seen" mark />
            <Stat label="Seen" value={n(t.totals.seen)} sub={`of ${n(t.totals.questions)}`} />
            <Stat
              label="Review"
              value={n(t.totals.due)}
              sub={t.totals.due > 0 ? 'worked into sets' : 'none due'}
              href={t.totals.due > 0 ? '/bank/review' : undefined}
            />
          </section>

          <section aria-labelledby="mock-h" className="flex flex-1 flex-col items-start gap-x-6 gap-y-4 bg-ls-paper p-5 sm:flex-row sm:items-center sm:px-7">
            <div className="min-w-0 flex-1">
              <h2 id="mock-h" className="plate text-ls-graphite">Mock exam</h2>
              <p className="mt-2 text-[16px]">
                Full length, timed, weighted like the real paper, from questions practice never shows you.
              </p>
              <p className="readout mt-1 text-[13px] text-ls-graphite">
                {t.mock.sittings > 0 ? `best ${t.mock.best}% · ${t.mock.sittings} sat` : 'not sat yet'}
                {!r.measured || r.coverage < 0.6 ? ' · most useful once more of the paper is measured' : ''}
              </p>
            </div>
            <Link
              href="/bank/mock"
              className="inline-flex h-12 shrink-0 items-center gap-2 border-[1.5px] border-ls-ink px-5 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper"
            >
              Sit a mock <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </section>
        </div>
      </div>

      {/* THE PAPER, AS A LEDGER */}
      <section aria-labelledby="ledger-h" className="mt-10">
        <div className="flex items-baseline justify-between gap-4 border-b-2 border-ls-ink pb-3">
          <h2 id="ledger-h" className="plate">
            Paper {t.paperCode}, by section
          </h2>
          <p className="plate hidden text-ls-graphite sm:block">Share · Seen · Right on fresh</p>
        </div>
        <ul>
          {t.sections.map((s) => (
            <LedgerRow key={s.id} s={s} passMark={t.passMark} />
          ))}
        </ul>
      </section>

      {/* THE HONEST UPGRADE */}
      <section aria-labelledby="academy-h" className="mt-10 grid gap-6 border border-ls-ink bg-ls-paper p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="plate text-ls-graphite">Academy</p>
          <h2 id="academy-h" className="w-semi mt-2 text-[24px] font-bold leading-tight">
            {t.stuck
              ? `${short(t.stuck.title)} is reading ${t.stuck.rate}% after ${n(t.stuck.seen)} questions.`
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
      <span className="readout mt-2 text-[24px] font-bold leading-none sm:text-[32px]">
        {mark ? <span className="mark">{value}</span> : value}
      </span>
      <span className="mt-1 text-[13px] text-ls-graphite">{sub}</span>
    </>
  );
  const cls = 'flex min-w-0 flex-col bg-ls-paper p-4 sm:p-5';
  return href ? (
    <Link href={href} className={cn(cls, 'hover:bg-ls-sheet')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function LedgerRow({ s, passMark }: { s: TodaySection; passMark: number }) {
  const pct = s.questions > 0 ? (s.seen / s.questions) * 100 : 0;
  const low = s.rate !== null && s.rate < passMark;
  return (
    <li className="border-b border-ls-rule">
      <Link
        href={`/bank/session?kind=section&section=${encodeURIComponent(s.id)}`}
        className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-4 hover:bg-ls-paper sm:grid-cols-[1fr_56px_200px_90px_64px_24px] sm:px-2"
      >
        <span className="text-[16px] font-medium">{s.title}</span>
        <span className="readout hidden text-right text-[13px] text-ls-graphite sm:block">{s.weightPct}%</span>
        <span className="relative hidden h-2 bg-ls-rule sm:block" aria-hidden="true">
          <span className="absolute inset-y-0 left-0 bg-ls-ink" style={{ width: `${pct}%` }} />
        </span>
        <span className="readout hidden text-right text-[13px] text-ls-graphite sm:block">
          {n(s.seen)}/{n(s.questions)}
        </span>
        <span className={cn('readout text-right text-[15px] font-semibold', low ? 'text-ls-pen' : 'text-ls-ink')}>
          {s.rate === null ? '—' : `${s.rate}%`}
        </span>
        <ArrowRight aria-hidden className="hidden h-4 w-4 text-ls-graphite transition-transform group-hover:translate-x-0.5 group-hover:text-ls-ink sm:block" />
        <span className="sr-only">Drill this section</span>
      </Link>
    </li>
  );
}
