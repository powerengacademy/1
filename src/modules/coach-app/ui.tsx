'use client';
/**
 * Shared pieces of the learner app: the brand mark, sheets and dialogs (Radix, portalled
 * into the themed root), the annunciator, segmented control, switch, number ticker.
 */
import * as Dialog from '@radix-ui/react-dialog';
import Link from 'next/link';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { ChapterView } from './model';
import { useTo } from './paper-provider';

export const spring = { type: 'spring', stiffness: 460, damping: 38, mass: 0.9 } as const;
export const ease = { duration: 0.24, ease: [0.2, 0.7, 0.2, 1] } as const;

/** The mark: a lit annunciator, 2 × 2 windows (one locked in). */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#232a31" />
      <rect x="6" y="6" width="9" height="9" rx="2" fill="#e2f1e7" />
      <rect x="17" y="6" width="9" height="9" rx="2" fill="#4a535c" />
      <rect x="6" y="17" width="9" height="9" rx="2" fill="#4a535c" />
      <rect x="17" y="17" width="9" height="9" rx="2" fill="#78aee3" />
    </svg>
  );
}

/** The brand, with the paper underneath when there is one ("3rd Class · 3A2"). */
export function Wordmark({ sub }: { sub?: string }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Mark />
      <span className="brand-word">
        Power Eng Academy
        {sub ? <small>{sub}</small> : null}
      </span>
    </span>
  );
}

function portal() {
  return typeof document === 'undefined' ? undefined : document.getElementById('cx-root') ?? undefined;
}

/** A bottom sheet on phones, a centred panel on larger screens. */
export function Sheet({
  open, onOpenChange, title, description, children, label,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  label?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={portal()} forceMount>
        {open ? (
          <>
            <Dialog.Overlay asChild>
              <motion.div className="cx-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ease} />
            </Dialog.Overlay>
            <Dialog.Content asChild aria-describedby={description ? undefined : undefined}>
              <motion.div
                className="cx-sheet"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring}
              >
                <div className="grip" />
                <div className="sheet-head">
                  <div style={{ display: 'grid', gap: 4 }}>
                    {label ? <p className="t-label">{label}</p> : null}
                    <Dialog.Title className="t-title" style={{ fontSize: 26 }}>{title}</Dialog.Title>
                    {description ? <Dialog.Description className="t-small">{description}</Dialog.Description> : <Dialog.Description className="sr">Details</Dialog.Description>}
                  </div>
                  <Dialog.Close className="icon-btn" aria-label="Close"><X size={22} /></Dialog.Close>
                </div>
                {children}
              </motion.div>
            </Dialog.Content>
          </>
        ) : null}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Confirm({
  open, onOpenChange, title, body, confirm, cancel = 'Cancel', danger, onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  body: ReactNode;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={portal()}>
        <Dialog.Overlay className="cx-overlay" />
        <Dialog.Content className="cx-dialog">
          <Dialog.Title className="t-head" style={{ fontSize: 22 }}>{title}</Dialog.Title>
          <Dialog.Description asChild><div className="t-body" style={{ fontSize: 16 }}>{body}</div></Dialog.Description>
          <div className="actions">
            <Dialog.Close className="btn btn-quiet btn-sm">{cancel}</Dialog.Close>
            <button className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { onConfirm(); onOpenChange(false); }}>{confirm}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} style={{ position: 'relative' }}>
          {o.value === value ? <motion.i layoutId={`seg-${label}`} className="seg-thumb" transition={spring} /> : null}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      <i />
    </button>
  );
}

/** A number that rolls to its new value. */
export function Ticker({ value, format = (n: number) => Math.round(n).toLocaleString('en-CA') }: { value: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, format);
  const [, force] = useState(0);
  useEffect(() => {
    const c = animate(mv, value, { duration: reduce ? 0 : 0.9, ease: [0.2, 0.7, 0.2, 1] });
    const u = text.on('change', () => force((n) => n + 1));
    return () => { c.stop(); u(); };
  }, [value, mv, text, reduce]);
  return <span className="num">{text.get()}</span>;
}

const TONE_LABEL: Record<ChapterView['tone'], string> = { none: 'not started', part: 'in progress', ok: 'every topic learned' };

/** The whole paper: one window per chapter. */
export function Annunciator({ chapters, nextId, linked = true, compact = false }: { chapters: ChapterView[]; nextId?: string | null; linked?: boolean; compact?: boolean }) {
  const to = useTo();
  const reduce = useReducedMotion();
  return (
    <ol className={`annun ${compact ? 'compact' : ''}`} aria-label="Chapters of the paper">
      {chapters.map((c, i) => {
        const cls = `win ${c.tone === 'ok' ? 'ok' : c.tone === 'part' ? 'part' : ''} ${c.id === nextId ? 'next' : ''} ${!c.hasContent ? 'soon' : ''}`;
        const status = !c.hasContent ? 'content arrives in a later release' : `${TONE_LABEL[c.tone]}, ${c.learned} of ${c.total} topics learned`;
        const inner = compact ? null : (
          <>
            <span className="n" aria-hidden><span>{String(c.order).padStart(2, '0')}</span>{c.id === nextId ? <span>next</span> : null}</span>
            <span className="t" aria-hidden>{c.title}</span>
            <span className="v" aria-hidden>
              <span>{!c.hasContent ? 'soon' : c.started ? `${c.pct}%` : '—'}</span>
            </span>
            {c.started ? (
              <span className="bar" aria-hidden>
                <i style={{ width: `${c.pct}%`, background: 'currentColor', opacity: 0.9 }} />
              </span>
            ) : null}
          </>
        );
        const motionProps = reduce ? {} : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { ...ease, delay: 0.02 * i } };
        return (
          <motion.li key={c.id} style={{ listStyle: 'none' }} {...motionProps}>
            {linked && c.hasContent ? (
              <Link href={to(`/chapters/${c.id}`)} className={cls} aria-label={`Chapter ${c.order}, ${c.title}: ${status}`}>{inner}</Link>
            ) : (
              <div className={cls} aria-label={`Chapter ${c.order}, ${c.title}: ${status}`} role="img">{inner}</div>
            )}
          </motion.li>
        );
      })}
    </ol>
  );
}
