'use client';
/**
 * The app frame. Phones: four tabs at the thumb (Today, Review, Exams, Grades; Review shows
 * how many wrong answers are due back today), the account
 * behind the avatar. Desktop: a side rail with the exam countdown and save status.
 */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, ClipboardCheck, Gauge, RotateCcw, UserRound } from 'lucide-react';
import { daysUntil, dueReviews, fmtDate } from '../model';
import { useCoach } from '../provider';
import { Wordmark, spring } from '../ui';

const TABS = [
  { href: '/coach', label: 'Today', Icon: Gauge },
  { href: '/coach/review', label: 'Review', Icon: RotateCcw },
  { href: '/coach/exams', label: 'Exams', Icon: ClipboardCheck },
  { href: '/coach/grades', label: 'Grades', Icon: BarChart3 },
] as const;

function active(path: string, href: string): boolean {
  if (href === '/coach') return path === '/coach' || path.startsWith('/coach/chapters');
  return path === href || path.startsWith(`${href}/`);
}

/** Sends a learner who hasn't set up their plan to setup (and renders nothing meanwhile). */
export function SetupGate({ children }: { children: ReactNode }) {
  const { progress } = useCoach();
  const router = useRouter();
  useEffect(() => {
    if (!progress.setupAt) router.replace('/coach/setup');
  }, [progress.setupAt, router]);
  return progress.setupAt ? <>{children}</> : null;
}

export function SyncNote() {
  const { sync } = useCoach();
  const text = sync === 'saved' ? 'All progress saved' : sync === 'saving' ? 'Saving…' : sync === 'offline' ? 'Offline: saved on this device, will sync' : 'Signed out: sign in to sync';
  const color = sync === 'offline' || sync === 'signed-out' ? 'var(--warn)' : 'var(--ink-3)';
  return (
    <p className="t-small" style={{ display: 'flex', alignItems: 'center', gap: 8, color, fontSize: 13.5 }} aria-live="polite">
      <span className="dot" style={{ background: sync === 'saved' ? 'var(--ok-fill)' : sync === 'saving' ? 'var(--ink-4)' : 'var(--warn-fill)' }} />
      {text}
    </p>
  );
}

export function AvatarLink() {
  const { name, email } = useCoach();
  const initial = (name ?? email ?? '?').trim().charAt(0).toUpperCase();
  return (
    <Link href="/coach/account" aria-label="Account and settings" className="avatar" style={{
      display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 20, textDecoration: 'none',
      background: 'var(--card)', boxShadow: 'inset 0 0 0 1px var(--hair), var(--shadow-1)', font: '700 16px/1 var(--display)', color: 'var(--ink)',
    }}>
      {initial}
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/coach';
  const { progress } = useCoach();
  const examAt = progress.state.examAt;
  const days = examAt ? daysUntil(examAt, Date.now()) : null;
  const toRedo = useMemo(() => dueReviews(progress, Date.now()).length, [progress]);
  const badge = (href: string) => (href === '/coach/review' && toRedo ? <span className="badge" aria-label={`${toRedo} due for review`}>{toRedo > 99 ? '99+' : toRedo}</span> : null);
  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <Link href="/coach" className="brand" aria-label="Today"><Wordmark /></Link>
        {TABS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="rail-link" aria-current={active(path, href) ? 'page' : undefined}>
            <Icon size={20} strokeWidth={1.9} aria-hidden /> {label}{badge(href)}
          </Link>
        ))}
        <Link href="/coach/account" className="rail-link" aria-current={active(path, '/coach/account') ? 'page' : undefined}>
          <UserRound size={20} strokeWidth={1.9} aria-hidden /> Account
        </Link>
        <div className="foot">
          {examAt && days !== null ? (
            <div className="well" style={{ padding: 14, display: 'grid', gap: 4 }}>
              <p className="t-label">{progress.examBooked ? '3A2 exam' : 'Target ready date'}</p>
              <p style={{ margin: 0, font: '700 26px/1 var(--display)' }}>{days > 0 ? `${days} days` : days === 0 ? 'Today' : 'Passed'}</p>
              <p className="t-small">{fmtDate(examAt)}</p>
            </div>
          ) : null}
          <SyncNote />
        </div>
      </nav>
      <main id="main" style={{ minWidth: 0 }}>{children}</main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ href, label, Icon }) => {
          const on = active(path, href);
          return (
            <Link key={href} href={href} className="tab" aria-current={on ? 'page' : undefined}>
              {on ? <motion.span layoutId="tab-pip" className="pip" transition={spring} /> : null}
              <span className="tab-ico"><Icon size={23} strokeWidth={on ? 2.2 : 1.8} aria-hidden />{badge(href)}</span>
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHead({ title, label, right, avatar = true }: { title: ReactNode; label?: ReactNode; right?: ReactNode; avatar?: boolean }) {
  return (
    <header className="page-head">
      <div style={{ display: 'grid', gap: 6 }}>
        {label ? <p className="t-label">{label}</p> : null}
        <h1 className="t-hero">{title}</h1>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {right}
        {avatar ? <span className="mobile-only"><AvatarLink /></span> : null}
      </div>
    </header>
  );
}
