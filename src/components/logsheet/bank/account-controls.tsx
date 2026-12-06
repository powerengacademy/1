'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Check } from 'lucide-react';
import type { PaperCode } from '@/contracts';
import { switchPracticePaper } from '@/modules/payments/practice-switch';
import { cn } from '@/lib/utils';

/** Opens Stripe's billing portal (card, invoices, cancel), returning here after. */
export function ManageBillingButton({ label = 'Manage billing or cancel' }: { label?: string }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  async function open() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ returnTo: 'bank' }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? 'Could not open billing.');
      window.location.assign(json.url);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : 'Could not open billing.');
    }
  }
  return (
    <div>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="inline-flex h-12 items-center gap-2 border-[1.5px] border-ls-ink px-5 text-[15px] font-semibold hover:bg-ls-ink hover:text-ls-paper disabled:opacity-60"
      >
        {busy ? 'Opening Stripe…' : label}
        {!busy && <ArrowUpRight aria-hidden className="h-4 w-4" />}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-[14px] text-ls-pen">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SwitchPaper {
  code: PaperCode;
  subject: string;
  classLevel: string;
}

/** The bank covers one paper; switching is free (a few a day). Progress on each paper is kept. */
export function PaperSwitcher({ papers, current }: { papers: SwitchPaper[]; current: PaperCode | null }) {
  const router = useRouter();
  const [pending, setPending] = React.useState<PaperCode | null>(null);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function pick(code: PaperCode) {
    if (code === current || pending) return;
    setPending(code);
    setMsg(null);
    const r = await switchPracticePaper(code);
    setPending(null);
    if (r.ok) {
      setMsg({ ok: true, text: `Switched to Paper ${code}. Your progress on every paper is kept.` });
      router.refresh();
    } else {
      setMsg({ ok: false, text: r.error ?? 'Could not switch right now.' });
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {papers.map((p) => {
          const on = p.code === current;
          return (
            <button
              key={p.code}
              type="button"
              onClick={() => pick(p.code)}
              disabled={Boolean(pending)}
              aria-pressed={on}
              className={cn(
                'relative flex min-h-[88px] flex-col items-start border bg-ls-paper p-3 text-left disabled:cursor-wait',
                on ? 'border-ls-ink shadow-[inset_0_0_0_1px_rgb(var(--ls-ink))]' : 'border-ls-rule hover:border-ls-ink',
              )}
            >
              <span className="plate text-[11px] text-ls-graphite">{p.classLevel} Class</span>
              <span className={cn('w-wide mt-1 text-[20px] font-bold leading-none', on && 'mark')}>{p.code}</span>
              <span className="mt-1.5 text-[13px] leading-snug">{pending === p.code ? 'Switching…' : p.subject}</span>
              {on && <Check aria-hidden className="absolute right-2.5 top-2.5 h-4 w-4" />}
            </button>
          );
        })}
      </div>
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={cn('mt-3 text-[14px]', msg.ok ? 'text-ls-graphite' : 'text-ls-pen')}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
