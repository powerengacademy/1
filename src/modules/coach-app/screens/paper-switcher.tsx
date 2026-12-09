'use client';
/**
 * The paper you're studying, and the way to change it. Every paper keeps its own plan,
 * progress and exams; switching just opens another one.
 */
import Link from 'next/link';
import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { CLASSES, CLASS_LABEL, classInDevelopment, paperList, papersOfClass, paperInfo } from '@/modules/papers';
import { usePaper } from '../paper-provider';
import { Sheet } from '../ui';

export function PaperSwitcher({ compact = false }: { compact?: boolean }) {
  const paper = usePaper();
  const [open, setOpen] = useState(false);
  const info = paperInfo(paper.paperId);
  return (
    <>
      <button type="button" className={`paper-switch ${compact ? 'compact' : ''}`} onClick={() => setOpen(true)}
        aria-label={`Paper ${paper.paperId}${info ? `, ${CLASS_LABEL[info.classLevel]}` : ''}. Change paper`}>
        <span className="ps-code">{paper.paperId}</span>
        {!compact && info ? <span className="ps-class">{CLASS_LABEL[info.classLevel]}</span> : null}
        <ChevronDown size={16} aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Your papers" label="Each paper keeps its own plan and progress">
        <div className="stack" style={{ gap: 18 }}>
          {CLASSES.filter((c) => !classInDevelopment(c)).map((c) => (
            <section key={c} aria-label={CLASS_LABEL[c]} style={{ display: 'grid', gap: 8 }}>
              <h3 className="t-label">{CLASS_LABEL[c]}</h3>
              <div className="card rows">
                {papersOfClass(c).map((p) => {
                  const here = p.code === paper.paperId;
                  const body = (
                    <>
                      <span className="grow">
                        <span className="title">{p.code}</span>
                        <span className="sub">{p.subject ?? 'In development'}</span>
                      </span>
                      {here ? <span className="chip chip-act"><Check size={14} aria-hidden /> Open</span>
                        : p.status === 'development' ? <span className="chip chip-plain">Coming</span>
                          : p.status === 'legacy' ? <span className="chip chip-plain">Older format</span> : null}
                    </>
                  );
                  return p.status === 'development' || here
                    ? <div key={p.code} className="row" aria-current={here ? 'true' : undefined} aria-disabled={!here}>{body}</div>
                    : <Link key={p.code} href={`/app/${p.code.toLowerCase()}`} className="row" onClick={() => setOpen(false)}>{body}</Link>;
                })}
              </div>
            </section>
          ))}
          <p className="t-small">
            {CLASSES.filter(classInDevelopment).map((c) => `${CLASS_LABEL[c]} (${paperList(c)})`).join(' and ')} in development.
          </p>
        </div>
      </Sheet>
    </>
  );
}

/** A quiet note on papers still served from the older bank format. */
export function FormatNote() {
  const paper = usePaper();
  if (paper.format !== 'legacy') return null;
  return (
    <p className="t-small format-note">
      Older format: {paper.paperId} is taught from our earlier lessons and question bank while it gets the
      new point-by-point treatment 3A2 has.
    </p>
  );
}
