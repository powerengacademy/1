import { afterEach, describe, it, expect, vi } from 'vitest';
import { SITE } from '@/contracts';
import {
  LANDING_FAQ,
  absoluteUrl,
  blogPostingJsonLd,
  faqPageJsonLd,
  organizationJsonLd,
  siteUrl,
  websiteJsonLd,
} from '../seo';

describe('seo: url helpers', () => {
  it('siteUrl falls back to SITE.url and strips trailing slash', () => {
    const url = siteUrl();
    expect(url).not.toMatch(/\/$/);
    expect(url.startsWith('http')).toBe(true);
  });

  it('absoluteUrl joins paths with a leading slash exactly once', () => {
    expect(absoluteUrl('/blog')).toBe(`${siteUrl()}/blog`);
    expect(absoluteUrl('blog')).toBe(`${siteUrl()}/blog`);
    expect(absoluteUrl('/')).toBe(`${siteUrl()}/`);
  });
});

/**
 * Fix #1 — localhost canonical poisoning. In PRODUCTION, no localhost/loopback
 * origin may ever be emitted as canonical/og:url/JSON-LD; it must fall back to the
 * real domain. In development the configured value is honoured.
 */
describe('seo: production never emits a localhost canonical', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const loopbacks = [
    'http://localhost:3000',
    'https://localhost',
    'http://127.0.0.1:3000',
    'http://0.0.0.0:3000',
  ];

  for (const bad of loopbacks) {
    it(`falls back to ${SITE.url} in production when NEXT_PUBLIC_SITE_URL=${bad}`, () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('NEXT_PUBLIC_SITE_URL', bad);
      const url = siteUrl();
      expect(url).toBe(SITE.url);
      expect(url).not.toMatch(/localhost|127\.0\.0\.1|0\.0\.0\.0/);
      // The JSON-LD nodes (their @id/url) must be clean too.
      const org = organizationJsonLd() as { '@id': string; url: string };
      expect(org['@id']).not.toMatch(/localhost|127\.0\.0\.1/);
      expect(org.url).toBe(SITE.url);
      expect(absoluteUrl('/pricing')).toBe(`${SITE.url}/pricing`);
    });
  }

  it('falls back to the real domain in production when the env is unset', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    expect(siteUrl()).toBe(SITE.url);
  });

  it('honours a real production domain', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://powerengacademy.com');
    expect(siteUrl()).toBe('https://powerengacademy.com');
  });

  it('honours a localhost value in development (dev convenience)', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000');
    expect(siteUrl()).toBe('http://localhost:3000');
  });
});

/**
 * Fix #6b — one canonical URL helper: canonical host === og:url host. Every URL
 * the SEO layer emits derives from siteUrl()/absoluteUrl(), so they share a host.
 */
describe('seo: canonical host === og:url host (single helper)', () => {
  it('all emitted absolute URLs share the siteUrl() host', () => {
    const host = new URL(siteUrl()).host;
    const samples = [
      absoluteUrl('/'),
      absoluteUrl('/pricing'),
      absoluteUrl('/blog'),
      absoluteUrl('/terms'),
      absoluteUrl('/courses'),
      (organizationJsonLd() as { url: string }).url,
      (websiteJsonLd() as { url: string }).url,
    ];
    for (const u of samples) {
      expect(new URL(u).host).toBe(host);
    }
  });
});

describe('seo: organization + website json-ld', () => {
  it('organization is a valid EducationalOrganization node carrying the disclaimer', () => {
    const org = organizationJsonLd();
    expect(org['@context']).toBe('https://schema.org');
    expect(org['@type']).toBe('EducationalOrganization');
    expect(org.name).toBe(SITE.name);
    expect(org.disclaimer).toBe(SITE.notAffiliatedDisclaimer);
  });

  it('website links to the organization node by @id', () => {
    const site = websiteJsonLd();
    expect(site['@type']).toBe('WebSite');
    expect(site.publisher).toEqual({ '@id': `${siteUrl()}/#organization` });
  });
});

describe('seo: faqPageJsonLd', () => {
  it('maps entries to Question/Answer pairs', () => {
    const json = faqPageJsonLd([{ question: 'Q?', answer: 'A.' }]) as {
      '@type': string;
      mainEntity: Array<{ '@type': string; name: string; acceptedAnswer: { text: string } }>;
    };
    expect(json['@type']).toBe('FAQPage');
    expect(json.mainEntity).toHaveLength(1);
    expect(json.mainEntity[0]).toMatchObject({
      '@type': 'Question',
      name: 'Q?',
      acceptedAnswer: { '@type': 'Answer', text: 'A.' },
    });
  });

  it('the landing FAQ includes the not-affiliated disclaimer somewhere', () => {
    const all = LANDING_FAQ.map((f) => f.answer).join(' ');
    expect(all).toContain('not affiliated');
    expect(LANDING_FAQ.length).toBeGreaterThanOrEqual(3);
  });

  // Fix #3 — the indexable FAQ must not carry the inaccurate $850 "exam paper"
  // figure, and must anchor against competing PREP courses, not a government fee.
  it('the cost FAQ uses the sourced anchor, never the false $850 exam-paper claim', () => {
    const all = LANDING_FAQ.map((f) => f.answer).join(' ');
    expect(all).not.toContain('$850');
    expect(all).not.toContain('$3,400');
    expect(all).not.toMatch(/accredited (exam )?paper/i);
    // The honest framing: competing prep courses, per paper, with no teaching.
    expect(all).toMatch(/competing prep courses/i);
    expect(all).toContain('$600');
  });
});

describe('seo: blogPostingJsonLd', () => {
  it('builds an absolute url and joins tags into keywords', () => {
    const json = blogPostingJsonLd({
      title: 'T',
      description: 'D',
      slug: 'my-post',
      datePublished: '2026-01-01',
      author: 'The Chief',
      tags: ['a', 'b'],
    });
    expect(json['@type']).toBe('BlogPosting');
    expect(json.url).toBe(absoluteUrl('/blog/my-post'));
    expect(json.keywords).toBe('a, b');
    expect(json.author).toEqual({ '@type': 'Person', name: 'The Chief' });
  });

  it('omits keywords when there are no tags', () => {
    const json = blogPostingJsonLd({
      title: 'T',
      description: 'D',
      slug: 's',
      datePublished: '2026-01-01',
      author: 'A',
    });
    expect(json.keywords).toBeUndefined();
  });
});
