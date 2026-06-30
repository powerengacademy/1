import { env } from '@/lib/env';

/**
 * Plausible (privacy-friendly web analytics) stub. The script tag is added in the
 * root layout only when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set. This helper fires
 * custom goals; it no-ops on the server or when Plausible is absent.
 */
type PlausibleFn = (event: string, options?: { props?: Record<string, string | number | boolean> }) => void;

export const isPlausibleEnabled = Boolean(env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN);

export function trackPlausible(
  event: string,
  props?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  const plausible = (window as unknown as { plausible?: PlausibleFn }).plausible;
  plausible?.(event, props ? { props } : undefined);
}
