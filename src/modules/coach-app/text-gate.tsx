'use client';
/** Shows its children once the text they read has arrived (see content.ts). */
import type { ReactNode } from 'react';
import type { TextNeed } from './content';
import { useText } from './use-text';

export function TextGate({ need, children, focus = false }: { need: TextNeed; children: () => ReactNode; focus?: boolean }) {
  const { state, retry } = useText(need);
  if (state === 'ready') return <>{children()}</>;
  return (
    <div className={focus ? 'focus' : 'page'}>
      <main className={focus ? 'focus-body' : undefined} style={{ display: 'grid', gap: 14, alignContent: 'center', minHeight: '50vh', justifyItems: 'center', textAlign: 'center' }}>
        {state === 'loading' ? (
          <p className="t-small" role="status">Opening…</p>
        ) : (
          <>
            <p className="t-body" role="alert">Couldn’t load this. Check your connection.</p>
            <button className="btn btn-primary" onClick={retry}>Try again</button>
          </>
        )}
      </main>
    </div>
  );
}
