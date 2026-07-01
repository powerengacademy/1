import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Source_Serif_4, Inter, IBM_Plex_Mono } from 'next/font/google';
import { CONTENT_FACTS, SITE, formatCount } from '@/contracts';
import { env } from '@/lib/env';
import { siteUrl } from '@/modules/marketing';
import { Toaster } from '@/components/ui';
import { AnalyticsProvider } from './analytics-provider';
import './globals.css';
// KaTeX styles for math rendering in lesson content ($…$ / $$…$$). Loaded app-wide
// so both the in-app lesson runner and the public lesson preview render stacked math.
import 'katex/dist/katex.min.css';

// Display headings: Source Serif 4 (CALIBRATED blueprint) — a true serif carries
// the system's warmth; keeps the --font-serif var name so no component rewires.
// "If it is a promise, it is the serif" — display use only, three weights.
const display = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
});
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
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
  themeColor: '#f6f1e7',
  colorScheme: 'light',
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
