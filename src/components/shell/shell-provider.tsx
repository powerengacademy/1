'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';

/**
 * ShellProvider — the client state for the Control Rail+ app shell (FORGE redesign).
 * Holds the committed nav density (expanded | rail), the transient hover/focus peek,
 * the ⌘K palette open-state, and a route-derived `immersive` flag. The committed mode
 * is persisted to a cookie so the SERVER can render the rail at the correct width on
 * first byte (zero layout flash / CLS). Global hotkeys: ⌘/Ctrl-K toggles the palette,
 * `[` toggles the rail (guarded against typing + a stored off-switch).
 */

export type NavMode = 'expanded' | 'rail';
export const NAV_COOKIE = 'pep_nav';
const SHORTCUTS_KEY = 'pep_shortcuts';

interface ShellContext {
  mode: NavMode;
  setMode: (m: NavMode) => void;
  toggleMode: () => void;
  peek: boolean;
  setPeek: (p: boolean) => void;
  immersive: boolean;
  paletteOpen: boolean;
  setPaletteOpen: (o: boolean) => void;
}

const Ctx = React.createContext<ShellContext | null>(null);

export function useShell(): ShellContext {
  const c = React.useContext(Ctx);
  if (!c) throw new Error('useShell must be used within <ShellProvider>');
  return c;
}

/** Routes where the rail force-collapses so the timer/content owns the viewport. */
function routeIsImmersive(pathname: string): boolean {
  return pathname === '/exam' || pathname.startsWith('/exam/');
}

function persist(mode: NavMode) {
  try {
    document.cookie = `${NAV_COOKIE}=${mode};path=/;max-age=31536000;samesite=lax`;
    window.localStorage.setItem(NAV_COOKIE, mode);
  } catch {
    /* storage may be unavailable (private mode) — non-fatal, state stays in memory */
  }
}

function shortcutsEnabled(): boolean {
  try {
    return window.localStorage.getItem(SHORTCUTS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function ShellProvider({
  initialMode,
  children,
}: {
  initialMode: NavMode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mode, setModeState] = React.useState<NavMode>(initialMode);
  const [peek, setPeek] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  const setMode = React.useCallback((m: NavMode) => {
    setModeState(m);
    persist(m);
  }, []);

  const toggleMode = React.useCallback(() => {
    setModeState((prev) => {
      const next: NavMode = prev === 'expanded' ? 'rail' : 'expanded';
      persist(next);
      return next;
    });
  }, []);

  // Global hotkeys.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (mod || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const typing =
        !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing || !shortcutsEnabled()) return;
      if (e.key === '[') {
        e.preventDefault();
        toggleMode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleMode]);

  // Reconcile the committed mode across tabs when this one regains focus.
  React.useEffect(() => {
    const onFocus = () => {
      try {
        const m = window.localStorage.getItem(NAV_COOKIE);
        if (m === 'expanded' || m === 'rail') setModeState(m);
      } catch {
        /* non-fatal */
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // Close the palette + drop any peek on navigation.
  React.useEffect(() => {
    setPaletteOpen(false);
    setPeek(false);
  }, [pathname]);

  const immersive = routeIsImmersive(pathname);

  const value = React.useMemo<ShellContext>(
    () => ({ mode, setMode, toggleMode, peek, setPeek, immersive, paletteOpen, setPaletteOpen }),
    [mode, setMode, toggleMode, peek, immersive, paletteOpen],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
