import '@testing-library/jest-dom/vitest';
import { vi, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

/**
 * jsdom has no PointerEvent (real browsers do). Framer Motion's `whileTap` press
 * gesture synthesizes a PointerEvent on keyboard activation (Space/Enter), which
 * throws an unhandled ReferenceError under jsdom. Polyfill a minimal PointerEvent
 * (extends MouseEvent) so motion-enabled buttons behave in tests. Browser-only
 * shim — no effect on app code.
 */
if (typeof globalThis.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    public pointerId: number;
    public pointerType: string;
    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? '';
    }
  }
  globalThis.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}

/**
 * Explicit per-test cleanup so DOM and sessionStorage don't leak between tests
 * in the same file. testing-library's auto-cleanup registers via the global
 * afterEach, but sessionStorage persists independently — LessonRunner stores
 * phase state under `lesson-phase-<objectiveId>` which must be cleared so
 * each test mounts from 'orient' (not from a prior test's final phase).
 */
afterEach(() => {
  cleanup();
  try { sessionStorage.clear(); } catch { /* noop in environments without storage */ }
});

/**
 * Default Next.js App Router mocks so Client Components that read navigation
 * (usePathname / useRouter / useSearchParams) render under jsdom. Individual
 * specs can override with vi.mocked(...) when they need to assert on routing.
 */
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));
