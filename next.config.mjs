/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Strict module boundaries are enforced via tsconfig paths + eslint, not webpack.
  // SSR/SSG/ISR are the default; do not add `output: 'export'` (we need server features).
  images: {
    remotePatterns: [
      // Supabase Storage public buckets (avatars, lesson media).
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
  async redirects() {
    return [
      // Blog slug renamed to match the article title — 301 the old URL to preserve SEO/links.
      {
        source: '/blog/what-a-power-engineer-actually-earns-in-canada',
        destination: '/blog/what-a-power-engineer-actually-does',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
