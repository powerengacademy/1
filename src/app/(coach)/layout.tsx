import type { Metadata } from 'next';
import localFont from 'next/font/local';
import '@/styles/control-room.css';

// The new learner app ("Control Room" design language). Pilot: kept out of search
// engines until the experience and its content are approved and verified.
export const metadata: Metadata = {
  title: 'Coach',
  robots: { index: false, follow: false },
};

const display = localFont({
  src: [
    { path: '../../fonts/barlow-semi-condensed-600.woff2', weight: '600', style: 'normal' },
    { path: '../../fonts/barlow-semi-condensed-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-cr-display',
  display: 'swap',
});
const body = localFont({
  src: '../../fonts/source-sans-3-var.woff2',
  weight: '200 900',
  variable: '--font-cr-body',
  display: 'swap',
});
const data = localFont({
  src: '../../fonts/red-hat-mono-var.woff2',
  weight: '300 700',
  variable: '--font-cr-data',
  display: 'swap',
});

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return <div className={`cr ${display.variable} ${body.variable} ${data.variable}`}>{children}</div>;
}
