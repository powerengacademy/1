'use client';
/** One real question from the free sample mock: answer it, see why. */
import Link from 'next/link';
import { useState } from 'react';
import type { SampleQuestion } from '../data';

export function TryQuestion({ q, cta }: { q: SampleQuestion; cta: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const t = q.text;
  const right = picked === t.correct;
  return (
    <div className="card card-pad try-q">
      <p className="t-label">{q.paper} · {q.chapter}</p>
      <h3 className="try-stem">{t.stem}</h3>
      <div className="opts" role="radiogroup" aria-label="Answers">
        {t.options.map((o) => {
          const state = !shown ? (picked === o.label ? 'sel' : '') : o.label === t.correct ? 'right' : picked === o.label ? 'wrong' : 'dim';
          return (
            <button key={o.label} type="button" role="radio" aria-checked={picked === o.label} disabled={shown}
              className={`opt ${state}`} onClick={() => setPicked(o.label)}>
              <span className="key">{o.label.toUpperCase()}</span><span>{o.text}</span>
            </button>
          );
        })}
      </div>
      {!shown ? (
        <button type="button" className="btn btn-primary btn-block" disabled={!picked} onClick={() => setShown(true)}>{picked ? 'Check' : 'Choose an answer'}</button>
      ) : (
        <div className="try-why" role="status">
          <p className={`chip ${right ? 'chip-ok' : 'chip-bad'}`} style={{ justifySelf: 'start' }}>{right ? 'Right' : `The answer is ${t.correct.toUpperCase()}`}</p>
          <p className="t-body">{t.explanation}</p>
          <Link href={cta} className="btn btn-primary btn-block">Take the free 20-question sample</Link>
        </div>
      )}
      <p className="t-small">Draft question, awaiting review by a certified power engineer.</p>
    </div>
  );
}
