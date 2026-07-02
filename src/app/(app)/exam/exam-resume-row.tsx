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

  return (
    <Link
      href={resume.href}
      className="flex min-h-[44px] w-fit max-w-full items-center gap-2 rounded-lg border border-accent-line bg-accent-soft px-4 py-2.5 text-label font-semibold text-accent transition-colors duration-fast hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <span className="truncate">
        Resume your in-progress {resume.label} exam — {resume.left} left
      </span>
      <span aria-hidden="true">&rarr;</span>
    </Link>
  );
}
