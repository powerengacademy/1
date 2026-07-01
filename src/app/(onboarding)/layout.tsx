import { SITE } from '@/contracts';

/**
 * Onboarding-specific layout — wider than the narrow auth layout (max-w-sm)
 * so the paywall/reveal three-column pricing grid has room to render.
 */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      {/* Static (not a link back to "/"): this is the acquisition funnel's first
          screen — a live wordmark link is a one-tap escape hatch mid-decision,
          same reason a checkout page's logo is never linked. */}
      <span className="flex items-center gap-2 font-saira text-2xl font-bold tracking-logo text-text">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
        {SITE.name}
      </span>
      <div className="w-full max-w-5xl">{children}</div>
    </main>
  );
}
