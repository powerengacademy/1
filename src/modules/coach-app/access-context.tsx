'use client';
/**
 * The learner's access to the open paper, resolved on the server (access-server) and handed
 * to every screen. The text route enforces the same rules, so this only decides what shows
 * as locked; it can't open anything.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Id } from '@/coach/types';
import { FULL_ACCESS, beatOpen, lessonOpen, questionOpen, type PaperAccess } from './access';
import { usePaper } from './paper-provider';

export interface AccessView extends PaperAccess {
  /** The plan couldn't be read just now: nothing shows as locked. */
  unknown: boolean;
  /** Everything is open (no upsell anywhere). */
  all: boolean;
  lesson: (id: Id) => boolean;
  beat: (id: Id) => boolean;
  question: (id: Id) => boolean;
}

const Ctx = createContext<PaperAccess | 'unknown'>(FULL_ACCESS);

export function AccessProvider({ access, children }: { access: PaperAccess | 'unknown'; children: ReactNode }) {
  return <Ctx.Provider value={access}>{children}</Ctx.Provider>;
}

export function useAccess(): AccessView {
  const raw = useContext(Ctx);
  const paper = usePaper();
  return useMemo(() => {
    const a = raw === 'unknown' ? FULL_ACCESS : raw;
    return {
      ...a,
      unknown: raw === 'unknown',
      all: a.course && a.bank,
      lesson: (id: Id) => lessonOpen(a, paper, id),
      beat: (id: Id) => beatOpen(a, paper, id),
      question: (id: Id) => questionOpen(a, paper, id),
    };
  }, [raw, paper]);
}

/**
 * Back from checkout (?checkout=success): the payment's webhook can land a moment after the
 * learner does, so this refreshes the plan every few seconds until it opens (about a minute
 * at most), then drops the query.
 */
export function CheckoutReturn() {
  const raw = useContext(Ctx);
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const back = params?.get('checkout') === 'success';
  const [first] = useState(() => JSON.stringify(raw));
  const changed = JSON.stringify(raw) !== first;
  const [tries, setTries] = useState(0);
  const done = changed || tries >= 20;
  useEffect(() => {
    if (!back) return;
    if (done) {
      const t = setTimeout(() => router.replace(path ?? '/app'), changed ? 2500 : 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => { router.refresh(); setTries((n) => n + 1); }, 3000);
    return () => clearTimeout(t);
  }, [back, done, changed, tries, router, path]);
  if (!back) return null;
  return (
    <p className="cx-toast" role="status" aria-live="polite" style={{ margin: 0 }}>
      {changed ? 'Payment received. Everything you bought is open.' : done ? 'Payment received. If anything still shows locked, reload in a minute.' : 'Payment received. Opening your plan…'}
    </p>
  );
}
