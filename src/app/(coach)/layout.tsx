import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/styles/coach.css';

// The learner app, rebuilt from zero ("Control Room" v2). Kept out of search engines
// until its content is verified and the founder switches the site over.
export const metadata: Metadata = {
  title: { default: 'Power Eng Academy', template: '%s · Power Eng Academy' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e2e5e8' },
    { media: '(prefers-color-scheme: dark)', color: '#11171e' },
  ],
  colorScheme: 'light dark',
  viewportFit: 'cover',
};

const display = localFont({
  src: [
    { path: '../../fonts/barlow-semi-condensed-600.woff2', weight: '600', style: 'normal' },
    { path: '../../fonts/barlow-semi-condensed-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-cx-display',
  display: 'swap',
});
const body = localFont({ src: '../../fonts/source-sans-3-var.woff2', weight: '200 900', variable: '--font-cx-body', display: 'swap' });
const data = localFont({ src: '../../fonts/red-hat-mono-var.woff2', weight: '300 700', variable: '--font-cx-data', display: 'swap' });

// Sets the theme before first paint so night shift never flashes white.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('pea.coach.theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.getElementById('cx-root').setAttribute('data-theme',d?'dark':'light')}catch(e){}})()`;

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="cx-root" className={`cx ${display.variable} ${body.variable} ${data.variable}`} data-theme="light" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      {children}
    </div>
  );
}
