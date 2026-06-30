'use client';

import { useEffect, useState } from 'react';

/**
 * @module lib/motion/use-has-mounted
 * False on the server AND the first client paint, true after mount. This lets
 * motion components render their VISIBLE final state in SSR / no-JS / slow-JS (so
 * content is NEVER blank waiting on hydration) and only animate IN once mounted.
 * Pair with a `motion` element: `initial={mounted && !reduced ? 'initial' : false}`.
 */
export function useHasMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
