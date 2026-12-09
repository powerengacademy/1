/**
 * Which sign-in providers are switched on in the Supabase project (Authentication →
 * Providers). Read from the public GET /auth/v1/settings, so a button is shown only for a
 * provider that works: an Apple or Google button that isn't enabled in Supabase sends people
 * to a raw "provider is not enabled" error page.
 */
import { env, isSupabaseConfigured } from '@/lib/env';

export function parseEnabledProviders(settings: unknown): Set<string> {
  const ext = (settings as { external?: unknown } | null)?.external;
  if (!ext || typeof ext !== 'object') return new Set();
  return new Set(Object.entries(ext as Record<string, unknown>).filter(([, on]) => on === true).map(([k]) => k));
}

/** The enabled providers, cached for five minutes. Empty when Supabase can't be reached. */
export async function enabledProviders(): Promise<Set<string>> {
  if (!isSupabaseConfigured) return new Set();
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      next: { revalidate: 300 },
    });
    return res.ok ? parseEnabledProviders(await res.json()) : new Set();
  } catch {
    return new Set();
  }
}
