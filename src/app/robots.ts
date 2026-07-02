import type { MetadataRoute } from 'next';
import { absoluteUrl, siteUrl } from '@/modules/marketing/seo';

/**
 * robots.txt — allow indexing of public marketing/catalog routes; disallow the
 * authenticated app + API surfaces. Points crawlers at the sitemap.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/dashboard',
          '/account',
          '/tutor',
          '/practice',
          '/exam',
          '/review',
          '/login',
          '/signup',
          '/forgot-password',
          '/reset-password',
          '/onboarding',
          '/subscribe',
          '/upgrade',
          '/billing',
          '/admin',
          '/academy',
          '/learn',
          '/curriculum',
          '/bench',
          '/plant-floor',
          '/maintenance',
        ],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: siteUrl(),
  };
}
