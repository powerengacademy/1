'use client';
/**
 * The learner app's state on the client: progress, background saving, theme, toasts.
 *
 * Saving: every change is applied instantly, kept in localStorage as "pending", and saved
 * ~0.6 s later with the version it was based on. If another device saved first, the two
 * copies are merged exactly (answers replayed) and saved again. Offline or an expired
 * session never loses work: pending stays local and is retried, and on the next visit
 * it's picked up if it was based on the copy the server still has.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { saveProgress } from './actions';
import { isProgress, merge, newProgress, trim, upgrade, type Progress, type Theme } from './model';

export type SyncState = 'saved' | 'saving' | 'offline' | 'signed-out';

interface Ctx {
  userId: string;
  email: string | null;
  name: string | null;
  progress: Progress;
  sync: SyncState;
  update: (fn: (p: Progress) => Progress) => void;
  /** Replace progress outright (after a reset). */
  replace: (p: Progress, version: number | null) => void;
  toast: (message: string) => void;
  buzz: (kind: 'tap' | 'right' | 'wrong') => void;
  flush: () => Promise<void>;
}

const CoachContext = createContext<Ctx | null>(null);

export function useCoach(): Ctx {
  const c = useContext(CoachContext);
  if (!c) throw new Error('useCoach outside CoachProvider');
  return c;
}

/** Unsaved work, per learner and paper. (Before 2026-12-08 there was one paper and no paper in the key.) */
const pendingKey = (u: string, paperId: string) => `pea.coach.pending.${u}.${paperId}`;
const legacyKey = (u: string) => `pea.coach.pending.${u}`;
export const THEME_KEY = 'pea.coach.theme';

interface Pending { data: Progress; base: number | null }

function readPending(userId: string, paperId: string): Pending | null {
  try {
    let raw = window.localStorage.getItem(pendingKey(userId, paperId));
    if (!raw) {
      raw = window.localStorage.getItem(legacyKey(userId));
      if (raw) window.localStorage.removeItem(legacyKey(userId));
    }
    if (!raw) return null;
    const p = JSON.parse(raw) as Pending;
    return isProgress(p.data) && p.data.paperId === paperId ? { ...p, data: upgrade(p.data) } : null;
  } catch {
    return null;
  }
}
function writePending(userId: string, paperId: string, p: Pending | null) {
  try {
    if (p) window.localStorage.setItem(pendingKey(userId, paperId), JSON.stringify(p));
    else window.localStorage.removeItem(pendingKey(userId, paperId));
  } catch {
    /* storage unavailable: saving still works online */
  }
}

export function applyTheme(theme: Theme) {
  const root = document.getElementById('cx-root');
  if (!root) return;
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

export function CoachProvider({
  paperId, userId, email, name, initial, initialVersion, children,
}: {
  /** The paper this progress is for ('3A2'). */
  paperId: string;
  userId: string;
  email: string | null;
  name: string | null;
  initial: Progress | null;
  initialVersion: number | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [progress, setProgress] = useState<Progress>(() => (initial ? upgrade(initial) : newProgress(userId, Date.now(), paperId)));
  const [sync, setSyncState] = useState<SyncState>('saved');
  const syncRef = useRef<SyncState>('saved');
  const setSync = useCallback((s: SyncState) => { syncRef.current = s; setSyncState(s); }, []);
  const [toastMsg, setToastMsg] = useState<{ id: number; text: string } | null>(null);

  const ref = useRef(progress);
  const version = useRef<number | null>(initialVersion);
  const dirty = useRef(false);
  const inflight = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryDelay = useRef(2000);
  const authRetried = useRef(false);

  const toast = useCallback((text: string) => setToastMsg({ id: Date.now(), text }), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const flush = useCallback(async (): Promise<void> => {
    if (inflight.current) {
      await inflight.current;
      if (!dirty.current) return;
    }
    if (!dirty.current) return;
    dirty.current = false;
    const snapshot = ref.current;
    const base = version.current;
    setSync('saving');
    const run = (async () => {
      try {
        const r = await saveProgress({ paperId: snapshot.paperId, baseVersion: base, data: snapshot });
        if (r.ok) {
          version.current = r.version;
          retryDelay.current = 2000;
          authRetried.current = false;
          if (!dirty.current) {
            writePending(userId, paperId, null);
            setSync('saved');
          }
          return;
        }
        if (r.reason === 'conflict') {
          // Another device saved first: merge both, keep going from the server's version.
          const merged = trim(merge(ref.current, r.server.data));
          version.current = r.server.version;
          ref.current = merged;
          setProgress(merged);
          dirty.current = true;
          writePending(userId, paperId, { data: merged, base: r.server.version });
          return;
        }
        if (r.reason === 'auth') {
          dirty.current = true;
          if (!authRetried.current) {
            // Re-render through middleware, which refreshes the session, then try again.
            authRetried.current = true;
            router.refresh();
            setTimeout(() => void flush(), 1500);
          } else {
            setSync('signed-out');
          }
          return;
        }
        throw new Error(r.reason);
      } catch {
        dirty.current = true;
        setSync('offline');
        const d = retryDelay.current;
        retryDelay.current = Math.min(60_000, d * 2);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), d);
      }
    })();
    inflight.current = run;
    await run;
    inflight.current = null;
    if (dirty.current && syncRef.current !== 'signed-out') {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 400);
    }
  }, [router, userId, paperId, setSync]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }, [flush]);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    const next = trim(fn(ref.current));
    if (next === ref.current) return;
    ref.current = next;
    setProgress(next);
    dirty.current = true;
    writePending(userId, paperId, { data: next, base: version.current });
    schedule();
  }, [schedule, userId, paperId]);

  const replace = useCallback((p: Progress, v: number | null) => {
    ref.current = p;
    version.current = v;
    dirty.current = false;
    writePending(userId, paperId, null);
    setProgress(p);
    setSync('saved');
  }, [userId, paperId, setSync]);

  const buzz = useCallback((kind: 'tap' | 'right' | 'wrong') => {
    if (!ref.current.prefs.haptics || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
    try {
      navigator.vibrate(kind === 'wrong' ? [18, 60, 18] : kind === 'right' ? 12 : 6);
    } catch {
      /* ignore */
    }
  }, []);

  // First mount: adopt unsaved local work if it was based on what the server still has.
  useEffect(() => {
    const pending = readPending(userId, paperId);
    if (pending && pending.base === initialVersion) {
      ref.current = pending.data;
      setProgress(pending.data);
      dirty.current = true;
      schedule();
    } else if (pending) {
      // Based on an older copy: merge it in rather than drop it.
      const merged = initial ? trim(merge(pending.data, initial)) : pending.data;
      ref.current = merged;
      setProgress(merged);
      dirty.current = true;
      writePending(userId, paperId, { data: merged, base: initialVersion });
      schedule();
    }
    setMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  // Theme follows prefs (and the OS, on "system").
  useEffect(() => {
    applyTheme(progress.prefs.theme);
    if (progress.prefs.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [progress.prefs.theme]);

  // Leaving the page: last-chance save (small bodies only; pending covers the rest).
  useEffect(() => {
    const leave = () => {
      if (!dirty.current) return;
      const body = JSON.stringify({ paperId: ref.current.paperId, baseVersion: version.current, data: ref.current });
      if (body.length > 60_000) return;
      try {
        void fetch('/api/coach/progress', { method: 'PUT', body, keepalive: true, headers: { 'content-type': 'application/json' } });
      } catch {
        /* pending is in localStorage */
      }
    };
    const vis = () => { if (document.visibilityState === 'hidden') leave(); };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', vis);
    const online = () => void flush();
    window.addEventListener('online', online);
    return () => {
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', online);
    };
  }, [flush]);

  const value = useMemo<Ctx>(() => ({ userId, email, name, progress, sync, update, replace, toast, buzz, flush }), [userId, email, name, progress, sync, update, replace, toast, buzz, flush]);

  return (
    <CoachContext.Provider value={value}>
      {mounted ? children : <div style={{ minHeight: '100dvh' }} aria-busy="true" />}
      <AnimatePresence>
        {toastMsg ? (
          <motion.div
            key={toastMsg.id}
            className="cx-toast"
            role="status"
            initial={{ opacity: 0, y: 16, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 8, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            {toastMsg.text}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </CoachContext.Provider>
  );
}
