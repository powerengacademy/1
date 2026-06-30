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
};

export default nextConfig;
