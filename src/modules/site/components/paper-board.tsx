/**
 * The paper board: the annunciator from the app, one window per certificate paper. A lit
 * window has content you can open today; a dark one is in development. True at a glance.
 */
import Link from 'next/link';
import type React from 'react';
import { CLASSES, CLASS_LABEL, papersOfClass } from '@/modules/papers';
import type { PaperStat } from '../data';

export function PaperBoard({ stats }: { stats: PaperStat[] }) {
  const by = new Map(stats.map((s) => [s.code, s]));
  let lit = 0;
  return (
    <div className="board" role="group" aria-label="Every paper, 4th Class to 1st. Lit papers are open now.">
      {CLASSES.map((c) => (
        <div key={c} className="board-row">
          <p className="board-class">{CLASS_LABEL[c]}</p>
          <ul className="board-wins">
            {papersOfClass(c).map((p) => {
              const s = by.get(p.code);
              return (
                <li key={p.code}>
                  {s ? (
                    <Link href={`/courses/${p.code.toLowerCase()}`} style={{ '--i': lit++ } as React.CSSProperties} className="win part board-win" aria-label={`${p.code}, ${p.subject}: ${s.questions} questions${s.format === 'native' ? ', rebuilt point by point' : ''}`}>
                      <span className="n"><span>{p.code}</span>{s.format === 'native' ? <span className="board-new" title="Rebuilt point by point" /> : null}</span>
                      <span className="v"><span>{s.questions.toLocaleString('en-CA')}</span><span className="board-q">q</span></span>
                    </Link>
                  ) : (
                    <span className="win board-win" aria-label={`${p.code}: in development`}>
                      <span className="n"><span>{p.code}</span></span>
                      <span className="v"><span>soon</span></span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function BoardLegend() {
  return (
    <p className="board-legend">
      <span><i style={{ background: '#e8ecef', boxShadow: 'inset 0 0 0 1px var(--hair)' }} /> Open now, with its question count</span>
      <span><i style={{ background: 'var(--win)' }} /> In development</span>
      <span><i className="board-new" style={{ width: 9, height: 9 }} /> Rebuilt point by point</span>
    </p>
  );
}
