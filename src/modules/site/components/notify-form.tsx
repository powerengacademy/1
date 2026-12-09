'use client';
/** "Tell me when it opens": an email for a class still in development (email_subscribers, pending). */
import { useState } from 'react';
import { captureEmail } from '@/modules/marketing/actions';

export function NotifyForm({ source, label }: { source: string; label: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await captureEmail({ email, source }).catch(() => ({ ok: false, message: 'That didn’t go through. Try again.' }));
    setState({ ok: r.ok, message: r.ok ? 'Done. We’ll email you when it opens.' : r.message ?? 'Check the address and try again.' });
    setBusy(false);
  };
  if (state?.ok) return <p className="t-body" role="status">{state.message}</p>;
  return (
    <form className="notify" onSubmit={submit}>
      <label className="sr-only" htmlFor={`n-${source}`}>Your email</label>
      <input id={`n-${source}`} type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit" className="btn btn-quiet" disabled={busy}>{busy ? <span className="spin" /> : null}{label}</button>
      {state && !state.ok ? <p className="t-small" role="alert" style={{ color: 'var(--bad)', flexBasis: '100%', margin: 0 }}>{state.message}</p> : null}
    </form>
  );
}
