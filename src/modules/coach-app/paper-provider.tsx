'use client';
/**
 * The paper a learner-app screen is about. Loads the paper's index (its own chunk, once per visit)
 * and provides it to every screen: usePaper() for the content, useTo() for links inside the paper.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { hasPaper, loadPaper, paperContent, type PaperContent } from './paper-content';

interface PaperCtx { paper: PaperContent; code: string }
const Ctx = createContext<PaperCtx | null>(null);

export function PaperProvider({ paperId, children }: { paperId: string; children: ReactNode }) {
  const [paper, setPaper] = useState<PaperContent | null>(() => (hasPaper(paperId) ? paperContent(paperId) : null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (paper?.paperId === paperId) return;
    let live = true;
    setPaper(hasPaper(paperId) ? paperContent(paperId) : null);
    loadPaper(paperId).then(
      (c) => { if (live) setPaper(c); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [paperId, paper]);

  if (!paper || paper.paperId !== paperId) {
    return (
      <div className="cx-loading" role="status" aria-live="polite">
        {failed ? (
          <p>
            This paper didn&apos;t load. Check your connection, then{' '}
            <button type="button" className="link" onClick={() => window.location.reload()}>try again</button>.
          </p>
        ) : (
          <p className="t-small">Loading {paperId}…</p>
        )}
      </div>
    );
  }
  return <Ctx.Provider value={{ paper, code: paperId.toLowerCase() }}>{children}</Ctx.Provider>;
}

function usePaperCtx(): PaperCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePaper outside PaperProvider');
  return c;
}

/** The paper's course, lessons, lookups and text. */
export const usePaper = (): PaperContent => usePaperCtx().paper;

/** Links inside the paper: to('/review') → '/app/3a2/review'; to() → '/app/3a2'. */
export function useTo(): (path?: string) => string {
  const { code } = usePaperCtx();
  return (path = '') => `/app/${code}${path}`;
}
