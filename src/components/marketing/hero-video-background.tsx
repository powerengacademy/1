'use client';

import * as React from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';

/**
 * Full-bleed, muted, looping background video for the landing hero. Decorative
 * (aria-hidden); a dark overlay in the hero keeps the white copy legible.
 *
 * Performance + a11y guards (the source can be heavy):
 *  - prefers-reduced-motion → render nothing (dark hero shows through).
 *  - shown on mobile + desktop, but skipped on Save-Data / 2g-slow connections so a poor
 *    cellular link never downloads it (Core Web Vitals + data).
 *  - a visible Pause/Play control (WCAG 2.2.2 Pause, Stop, Hide for >5s motion).
 */
export function HeroVideoBackground({ src }: { src: string }) {
  const reduced = useReducedMotionSafe();
  const [show, setShow] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    if (reduced) return;
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    const saveData = conn?.saveData === true;
    const slow = Boolean(conn?.effectiveType && /(^|\b)(2g|slow)/.test(conn.effectiveType));
    // Mobile + desktop (founder's call) — still skipped on Save-Data / 2g-slow so a poor
    // cellular link never pulls the heavy clip. (Re-encoding to <8MB is a backlog item.)
    if (!saveData && !slow) setShow(true);
  }, [reduced]);

  if (reduced || !show) return null;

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
        <source src={src} type="video/mp4" />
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
  );
}
