'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui';
import { cn } from '@/lib/utils';
import { NAV_ICONS } from './nav-icons';
import type { NavIconKey, NavItem } from './nav-config';
import { useShell } from './shell-provider';

interface Entry {
  label: string;
  href: string;
  iconKey: NavIconKey;
  section: 'Go to' | 'Account';
  hint?: string;
}

/**
 * CommandPalette — the advertised ⌘K "Quick-Jump" deck. Opens from the rail's Jump
 * control, the mobile ContextBar pill, or ⌘/Ctrl-K anywhere. A filtered combobox over
 * every reachable destination + the account actions, driven entirely by the keyboard
 * (↑/↓ move, Enter navigates, Esc closes). Built on the Radix Dialog so focus-trap,
 * Escape, and return-focus come for free.
 */
export function CommandPalette({
  destinations,
  isAdmin,
}: {
  destinations: NavItem[];
  isAdmin: boolean;
}) {
  const { paletteOpen, setPaletteOpen } = useShell();
  const router = useRouter();
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);

  const entries = React.useMemo<Entry[]>(() => {
    const seen = new Set<string>();
    const go: Entry[] = [];
    for (const d of destinations) {
      if (seen.has(d.href)) continue;
      seen.add(d.href);
      go.push({
        label: d.label,
        href: d.href,
        iconKey: d.iconKey,
        section: 'Go to',
        hint: d.access === 'locked' ? 'Upgrade' : undefined,
      });
    }
    const account: Entry[] = [
      { label: 'Account & courses', href: '/account', iconKey: 'account', section: 'Account' },
      { label: 'Help', href: '/help', iconKey: 'more', section: 'Account' },
    ];
    if (isAdmin) account.push({ label: 'Admin', href: '/admin', iconKey: 'admin', section: 'Account' });
    return [...go, ...account];
  }, [destinations, isAdmin]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? entries.filter((e) => e.label.toLowerCase().includes(q)) : entries;
  }, [entries, query]);

  React.useEffect(() => {
    if (paletteOpen) {
      setQuery('');
      setActive(0);
    }
  }, [paletteOpen]);
  React.useEffect(() => {
    setActive(0);
  }, [query]);

  const choose = React.useCallback(
    (entry?: Entry) => {
      const target = entry ?? filtered[active];
      if (!target) return;
      setPaletteOpen(false);
      router.push(target.href);
    },
    [filtered, active, router, setPaletteOpen],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose();
    }
  };

  return (
    <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
      <DialogContent aria-label="Quick jump" className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Quick jump</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search size={18} className="shrink-0 text-text-muted" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={filtered[active] ? `palette-opt-${active}` : undefined}
            aria-label="Jump to a page"
            placeholder="Jump to a page…"
            className="h-12 w-full bg-transparent text-body text-text outline-none placeholder:text-text-muted"
          />
        </div>
        <ul
          id="palette-listbox"
          role="listbox"
          aria-label="Destinations"
          className="max-h-[52vh] overflow-y-auto p-2"
        >
          {filtered.length === 0 && (
            <li className="px-3 py-6 text-center text-body-sm text-text-muted">No matches.</li>
          )}
          {filtered.map((e, i) => {
            const showHeader = i === 0 || filtered[i - 1]?.section !== e.section;
            const Icon = NAV_ICONS[e.iconKey];
            const selected = i === active;
            return (
              <React.Fragment key={`${e.section}-${e.href}-${e.label}`}>
                {showHeader && (
                  <li
                    role="presentation"
                    className="px-3 pb-1 pt-2 font-mono text-micro uppercase tracking-label text-text-muted"
                  >
                    {e.section}
                  </li>
                )}
                <li id={`palette-opt-${i}`} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(e)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-body transition-colors duration-fast',
                      selected ? 'bg-accent-soft text-accent-hover' : 'text-text-secondary hover:bg-surface-2',
                    )}
                  >
                    <Icon size={18} aria-hidden="true" className="shrink-0" />
                    <span className="flex-1 truncate">{e.label}</span>
                    {e.hint && (
                      <span className="font-mono text-micro uppercase tracking-label text-text-muted">
                        {e.hint}
                      </span>
                    )}
                  </button>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
