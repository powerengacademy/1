'use client';

import * as React from 'react';
import Link from 'next/link';
import { isResumable, readExamSnapshot, remainingFromSnapshot } from './exam-resume';

interface ExamResumeRowProps {
  papers: { id: string; code: string }[];
}

/**
 * Resume notice on the paper-picker screen (sweep #9b): an in-progress timed
 * attempt survives reloads via its sessionStorage snapshot, but the picker gave
 * no hint one existed — choosing a different paper silently discarded it (the
 * runner drops mismatched-paper snapshots by design). Client-only because the
 * snapshot lives in sessionStorage; renders nothing when there is no live
 * attempt, so the picker is unchanged for everyone else.
 */
export function ExamResumeRow({ papers }: ExamResumeRowProps) {
  const [resume, setResume] = React.useState<{
    href: string;
    label: string;
    left: string;
  } | null>(null);

  React.useEffect(() => {
    const snap = readExamSnapshot();
    const now = Date.now();
    if (!isResumable(snap, now)) return;
    const secs = remainingFromSnapshot(snap, now);
    const paperId = snap.paperId ?? null;
    const code = paperId ? (papers.find((p) => p.id === paperId)?.code ?? null) : null;
    // A paper-scoped snapshot whose paper no longer exists can't be routed back.
    if (paperId && !code) return;
    setResume({
      href: paperId ? `/exam?paper=${encodeURIComponent(paperId)}` : '/exam?paper=all',
      label: code ? `Paper ${code}` : 'whole-class',
      left: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
    });
  }, [papers]);

  if (!resume) return null;

  // An amber ANNUNCIATOR tile — a live attempt is an alarm, not a link; it
  // must read as the loudest object on the picker (Zeigarnik). warning-soft is
  // a paper-family surface, self-contained AA on the iron briefing panel.
  return (
    <Link
      href={resume.href}
      className="flex w-full max-w-xl items-center justify-between gap-4 rounded-xl border border-warning-border border-l-4 border-l-warning bg-warning-soft px-4 py-3 transition-colors duration-fast hover:brightness-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
    >
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-warning-text">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-warning motion-safe:animate-pulse" />
          Live attempt — {resume.label} · {resume.left} left
        </span>
        <span className="mt-1 block text-[14px] font-semibold text-warning-text">
          Resume your in-progress exam
        </span>
      </span>
      <span aria-hidden="true" className="font-mono text-warning-text">
        &rarr;
      </span>
    </Link>
  );
}
