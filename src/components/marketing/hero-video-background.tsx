'use client';

import * as React from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

type NetworkInformationLike = { saveData?: boolean; effectiveType?: string };
type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/** Start within this bound even on a busy main thread (requestIdleCallback timeout). */
const IDLE_TIMEOUT_MS = 2500;
/** Safari has no requestIdleCallback — a short post-load delay is the stand-in. */
const IDLE_FALLBACK_MS = 1500;

/**
 * Full-bleed, muted, looping background video for the landing hero. Decorative
 * (aria-hidden); a dark overlay in the hero keeps the white copy legible.
 *
 * Performance + a11y guards (the source is a ~3 MB mp4 — heavy):
 *  - prefers-reduced-motion → render nothing (dark hero + poster show through).
 *  - Save-Data, or a REPORTED effectiveType below '4g' (slow-2g/2g/3g) → never load.
 *  - No Network Information API (Safari/Firefox report nothing) → allowed, but ONLY
 *    through the idle gate below — the poster-first hero is the designed fallback,
 *    so a late-starting video costs nothing.
 *  - Idle-load gate for everyone who passes: the video mounts only after the window
 *    `load` event AND the hero is actually on screen (IntersectionObserver — also
 *    stops the mobile layout, where the hero video container is display:none, from
 *    downloading a clip it never shows) AND the main thread goes idle
 *    (requestIdleCallback with a timeout; setTimeout fallback for Safari). LCP and
 *    the critical path are long settled before the first video byte moves.
 *  - a visible Pause/Play control (WCAG 2.2.2 Pause, Stop, Hide for >5s motion).
 *
 * Assets are compressed 24fps loops with audio stripped: webm (VP9) preferred,
 * mp4 (H.264) fallback. The caller passes the variant sized for its breakpoint
 * (720p web ~0.85 MB webm / ~1 MB mp4; 360p mobile ~0.38 MB webm / ~0.44 MB mp4).
 */
export function HeroVideoBackground({ webm, mp4 }: { webm?: string; mp4: string }) {
  const reduced = useReducedMotionSafe();
  const [show, setShow] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (reduced) return;

    // ---- Connection gate (cheap, synchronous) ----
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    if (conn?.saveData === true) return;
    const effectiveType = conn?.effectiveType;
    // Block-list: anything the browser REPORTS as below 4g (slow-2g | 2g | 3g).
    // An undefined API (Safari/Firefox) falls through — gated by idle-load below.
    if (effectiveType && effectiveType !== '4g') return;

    // ---- Idle-load gate: window load + hero visible + main thread idle ----
    let cancelled = false;
    let idleId: number | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let observer: IntersectionObserver | null = null;
    let windowLoaded = document.readyState === 'complete';
    let heroVisible = false;
    let idleScheduled = false;

    const win = window as IdleWindow;

    const start = () => {
      if (!cancelled) setShow(true);
    };

    const scheduleIdleStart = () => {
      if (idleScheduled || cancelled) return;
      idleScheduled = true;
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(start, { timeout: IDLE_TIMEOUT_MS });
      } else {
        idleTimer = setTimeout(start, IDLE_FALLBACK_MS);
      }
    };

    const maybeStart = () => {
      if (windowLoaded && heroVisible) scheduleIdleStart();
    };

    const onLoad = () => {
      windowLoaded = true;
      maybeStart();
    };
    if (!windowLoaded) window.addEventListener('load', onLoad, { once: true });

    if (typeof IntersectionObserver === 'function' && sentinelRef.current) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          heroVisible = true;
          observer?.disconnect();
          observer = null;
          maybeStart();
        }
      });
      observer.observe(sentinelRef.current);
    } else {
      // No IO (or no DOM yet): treat as visible — load still waits for window idle.
      heroVisible = true;
      maybeStart();
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', onLoad);
      observer?.disconnect();
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (idleTimer !== null) clearTimeout(idleTimer);
    };
  }, [reduced]);

  if (reduced) return null;

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <>
      {/* Zero-cost visibility sentinel: mounted pre-video so the IntersectionObserver
          has something to watch while the clip is still ungated. */}
      <div ref={sentinelRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      {show && (
        <>
          <video
            ref={videoRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/hero-poster.jpg"
            aria-hidden="true"
            tabIndex={-1}
          >
            {/* webm first (smaller); mp4 is the Safari/older fallback. */}
            {webm && <source src={webm} type="video/webm" />}
            <source src={mp4} type="video/mp4" />
          </video>
          {/* Bottom-right + quieter: top-right collided visually with the hero panel
              and read as an unexplained floating control in the first fold (blind-
              panel finding). Still a real WCAG 2.2.2 pause control — 44px hit area,
              just visually subdued until hovered/focused. */}
          <button
            type="button"
            onClick={toggle}
            aria-label={paused ? 'Play background video' : 'Pause background video'}
            className="absolute bottom-4 right-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/30 text-white/70 backdrop-blur transition-colors hover:bg-black/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
        </>
      )}
    </>
  );
}
