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
        disallow: ['/api/', '/dashboard', '/account', '/tutor', '/practice', '/exam', '/review'],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: siteUrl(),
  };
}
