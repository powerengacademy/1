'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export interface BankNavItem {
  href: string;
  label: string;
  /** Small mono count (e.g. reviews due). */
  count?: number;
}

function isActive(pathname: string, href: string) {
  return href === '/bank' ? pathname === '/bank' : pathname.startsWith(href);
}

/** Desktop: ruled tabs in the top bar. */
export function BankTopNav({ items }: { items: BankNavItem[] }) {
  const pathname = usePathname() ?? '';
  return (
    <nav aria-label="Question bank" className="hidden h-full items-stretch md:flex">
      {items.map((it) => {
        const active = isActive(pathname, it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center gap-2 border-l border-ls-night-rule px-5 text-[15px] font-medium transition-colors last:border-r',
              active ? 'text-ls-paper' : 'text-ls-dim hover:bg-ls-night-2 hover:text-ls-paper',
            )}
          >
            {it.label}
            {it.count ? (
              <span className="readout bg-ls-mark px-1.5 py-0.5 text-[11px] font-semibold text-ls-ink">{it.count}</span>
            ) : null}
            {active && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-ls-mark" />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Mobile: a bottom bar in the thumb zone (Fitts). */
export function BankBottomNav({ items }: { items: BankNavItem[] }) {
  const pathname = usePathname() ?? '';
  // A set is focus mode: its own action bar owns the thumb zone.
  if (pathname.startsWith('/bank/session')) return null;
  return (
    <nav
      aria-label="Question bank"
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-ls-night-rule bg-ls-night pb-[env(safe-area-inset-bottom)] md:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((it) => {
        const active = isActive(pathname, it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-semibold',
              active ? 'text-ls-paper' : 'text-ls-dim',
            )}
          >
            {active && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[3px] bg-ls-mark" />}
            <span>{it.label}</span>
            {it.count ? (
              <span className="readout bg-ls-mark px-1 text-[10px] text-ls-ink">{it.count}</span>
            ) : (
              <span className="h-[15px]" aria-hidden="true" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
