import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import localFont from 'next/font/local';
import { CONTENT_FACTS, SITE, formatCount } from '@/contracts';
import { env } from '@/lib/env';
import { siteUrl } from '@/modules/marketing';
import { Toaster } from '@/components/ui';
import { AnalyticsProvider } from './analytics-provider';
import './globals.css';
// NOTE: katex.min.css is intentionally NOT imported here. Math renders only in the
// (app) group (lesson runner/reader, tutor, practice sheet) and the public lesson
// preview — the stylesheet is imported at those boundaries so marketing/auth/
// onboarding visitors never download it.

// Fonts are SELF-HOSTED (src/fonts, latin subset, SIL OFL) so a build never
// depends on Google Fonts answering (a bad response failed two production deploys).
// Display headlines: Barlow Semi Condensed (industrial signage lineage). Keeps the
// --font-serif var name so no component rewires.
const display = localFont({
  src: [
    { path: '../fonts/barlow-semi-condensed-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/barlow-semi-condensed-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-serif',
  display: 'swap',
});
// UI + body: IBM Plex Sans (variable). Keeps the --font-inter var name so no component rewires.
const inter = localFont({
  src: '../fonts/ibm-plex-sans-var.woff2',
  weight: '100 700',
  style: 'normal',
  variable: '--font-inter',
  display: 'swap',
});
const mono = localFont({
  src: [
    { path: '../fonts/ibm-plex-mono-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/ibm-plex-mono-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/ibm-plex-mono-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/ibm-plex-mono-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
});

// One canonical base for EVERY URL emitter (metadataBase, canonicals, og:url,
// sitemap, robots, JSON-LD) — siteUrl() guards against a localhost value in prod.
const BASE_URL = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s · ${SITE.name}`,
  },
  description: `Earn your Canadian power-engineering ticket with the Chief — guided lessons, ${formatCount(
    CONTENT_FACTS.questionCount,
  )} audited practice questions, and a ${CONTENT_FACTS.examSimQuestions}-question SOPEEC-weighted exam simulator. Rigorous, SOPEEC-aligned, from your 4th class toward chief engineer.`,
  applicationName: SITE.name,
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    title: `${SITE.name} — ${SITE.tagline}`,
    url: BASE_URL,
  },
  // The opengraph-image.tsx / twitter-image are picked up automatically; declaring
  // the card type ensures large-image rendering on X.
  twitter: {
    card: 'summary_large_image',
    title: `${SITE.name} — ${SITE.tagline}`,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#f3f4f6',
  colorScheme: 'light',
  // On-screen keyboard RESIZES the layout viewport (Chrome/Android) instead of
  // overlaying it — dvh-sized rooms (the tutor chat) compress so the composer
  // stays visible above the keyboard rather than hiding behind it.
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <AnalyticsProvider>{children}</AnalyticsProvider>
        <Toaster />
        {env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN && (
          <Script
            defer
            data-domain={env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
            src="https://plausible.io/js/script.js"
          />
        )}
      </body>
    </html>
  );
}
