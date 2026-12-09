'use client';
import { useEffect, useState } from 'react';
import type { TextNeed } from './content';
import { usePaper } from './paper-provider';

export type TextState = 'loading' | 'ready' | 'error';

/**
 * Loads the text a screen needs: 'ready' once it's here (straight away if it already was),
 * 'error' if it couldn't be fetched, with retry() to try again.
 */
export function useText(need: TextNeed): { state: TextState; retry: () => void } {
  const { hasText, loadText } = usePaper();
  const key = JSON.stringify(need);
  const [state, setState] = useState<TextState>(() => (hasText(need) ? 'ready' : 'loading'));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    const n = JSON.parse(key) as TextNeed;
    if (hasText(n)) { setState('ready'); return; }
    setState('loading');
    loadText(n).then(
      () => { if (live) setState(hasText(n) ? 'ready' : 'error'); },
      () => { if (live) setState('error'); },
    );
    return () => { live = false; };
  }, [key, attempt, hasText, loadText]);
  return { state, retry: () => setAttempt((a) => a + 1) };
}
