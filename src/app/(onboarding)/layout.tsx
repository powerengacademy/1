import Link from 'next/link';
import { SITE } from '@/contracts';

/**
 * Onboarding-specific layout — wider than the narrow auth layout (max-w-sm)
 * so the paywall/reveal three-column pricing grid has room to render.
 */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Link
        href="/"
        className="flex items-center gap-2 font-saira text-2xl font-bold tracking-logo text-text"
      >
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
        {SITE.name}
      </Link>
      <div className="w-full max-w-5xl">{children}</div>
    </main>
  );
}
