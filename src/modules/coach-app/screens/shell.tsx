'use client';
/**
 * The app frame. Phones: five tabs at the thumb (Today, Course, Exam bank, Review, Grades;
 * Review shows how many wrong answers are due back today), the account
 * behind the avatar. Desktop: a side rail with the exam countdown and save status.
 */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, BookOpen, ClipboardCheck, Gauge, RotateCcw, UserRound } from 'lucide-react';
import { daysUntil, dueReviews, fmtDate } from '../model';
import { useCoach } from '../provider';
import { Wordmark, spring } from '../ui';
import { usePaper, useTo } from '../paper-provider';
import { CLASS_LABEL, paperInfo } from '@/modules/papers';
import { PaperSwitcher } from './paper-switcher';
import { CheckoutReturn } from '../access-context';

/** Tabs, as paths inside the paper ('' = Today). */
const TABS = [
  { href: '', label: 'Today', Icon: Gauge },
  { href: '/course', label: 'Course', Icon: BookOpen },
  { href: '/exams', label: 'Exam bank', Icon: ClipboardCheck },
  { href: '/review', label: 'Review', Icon: RotateCcw },
  { href: '/grades', label: 'Grades', Icon: BarChart3 },
] as const;

/** Is `href` (a full path) the current tab? `home` is the paper's Today. */
function active(path: string, href: string, home: string): boolean {
  if (href === home) return path === home;
  if (href === `${home}/course`) return path === href || path.startsWith(`${home}/chapters`);
  return path === href || path.startsWith(`${href}/`);
}

/** Sends a learner who hasn't set up their plan to setup (and renders nothing meanwhile). */
export function SetupGate({ children }: { children: ReactNode }) {
  const { progress } = useCoach();
  const router = useRouter();
  const to = useTo();
  useEffect(() => {
    if (!progress.setupAt) router.replace(to('/setup'));
  }, [progress.setupAt, router, to]);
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
  const to = useTo();
  return (
    <Link href={to('/account')} aria-label="Account and settings" className="avatar" style={{
      display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 20, textDecoration: 'none',
      background: 'var(--card)', boxShadow: 'inset 0 0 0 1px var(--hair), var(--shadow-1)', font: '700 16px/1 var(--display)', color: 'var(--ink)',
    }}>
      {initial}
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const to = useTo();
  const { paperId } = usePaper();
  const info = paperInfo(paperId);
  const home = to();
  const path = usePathname() ?? home;
  const { progress } = useCoach();
  const examAt = progress.state.examAt;
  const days = examAt ? daysUntil(examAt, Date.now()) : null;
  const toRedo = useMemo(() => dueReviews(progress, Date.now()).length, [progress]);
  const badge = (href: string) => (href === '/review' && toRedo ? <span className="badge" aria-label={`${toRedo} due for review`}>{toRedo > 99 ? '99+' : toRedo}</span> : null);
  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <Link href={home} className="brand" aria-label="Today"><Wordmark sub={info ? CLASS_LABEL[info.classLevel] : undefined} /></Link>
        <PaperSwitcher />
        {TABS.map(({ href, label, Icon }) => (
          <Link key={href} href={to(href)} className="rail-link" aria-current={active(path, to(href), home) ? 'page' : undefined}>
            <Icon size={20} strokeWidth={1.9} aria-hidden /> {label}{badge(href)}
          </Link>
        ))}
        <Link href={to('/account')} className="rail-link" aria-current={active(path, to('/account'), home) ? 'page' : undefined}>
          <UserRound size={20} strokeWidth={1.9} aria-hidden /> Account
        </Link>
        <div className="foot">
          {examAt && days !== null ? (
            <div className="well" style={{ padding: 14, display: 'grid', gap: 4 }}>
              <p className="t-label">{progress.examBooked ? `${progress.paperId} exam` : 'Target ready date'}</p>
              <p style={{ margin: 0, font: '700 26px/1 var(--display)' }}>{days > 0 ? `${days} days` : days === 0 ? 'Today' : 'Passed'}</p>
              <p className="t-small">{fmtDate(examAt)}</p>
            </div>
          ) : null}
          <SyncNote />
        </div>
      </nav>
      <main id="main" style={{ minWidth: 0 }}>{children}</main>
      <CheckoutReturn />
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ href, label, Icon }) => {
          const on = active(path, to(href), home);
          return (
            <Link key={href} href={to(href)} className="tab" aria-current={on ? 'page' : undefined}>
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
