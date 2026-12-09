import type { Metadata, Viewport } from 'next';
import '@/styles/coach.css';
import { CX_FONTS, THEME_SCRIPT } from '@/modules/coach-app/fonts';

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

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="cx-root" className={`cx ${CX_FONTS}`} data-theme="light" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      {children}
    </div>
  );
}
