'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui';
import { useReducedMotionSafe } from '@/lib/motion/use-reduced-motion-safe';
import { CheckoutButton } from '@/modules/payments/components/checkout-button';
import type { PriceKey } from '@/modules/payments/pricing';

/**
 * A primary CTA that gently pulses to draw the eye ("Start now"). Motion-safe — the
 * pulse stops under prefers-reduced-motion. With `priceKey` it starts Stripe checkout
 * (CheckoutButton, which sends anonymous users to sign-up first); otherwise it links
 * to `href`.
 */
export function PulseCta({
  label,
  href,
  priceKey,
  variant = 'primary',
  srLabel,
  pulse = true,
}: {
  label: string;
  href?: string;
  priceKey?: PriceKey;
  variant?: 'primary' | 'ghost';
  /** Distinct accessible name for the link when several CTAs share the same visible
   *  label (e.g. multiple "Start now" buttons) — WCAG 2.4.4. */
  srLabel?: string;
  /** Cadence law: max ONE pulsing element per viewport — grids pass pulse only
   *  to their flagship card and render the rest still. */
  pulse?: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const still = reduced || !pulse;
  return (
    <motion.div
      // Two pulses draw the eye; forever is noise (an unpaused infinite loop
      // also breaches the 5s auto-motion budget, WCAG 2.2.2). repeat:1 = two
      // cycles, 4s total, then rest.
      animate={still ? {} : { scale: [1, 1.035, 1] }}
      transition={still ? {} : { duration: 2, repeat: 1, ease: 'easeInOut' }}
    >
      {priceKey ? (
        <CheckoutButton priceKey={priceKey} label={label} highlighted={variant === 'primary'} />
      ) : href ? (
        <Button asChild fullWidth variant={variant} className="shadow-accent">
          <Link href={href} aria-label={srLabel}>
            {label}
          </Link>
        </Button>
      ) : (
        // Never emit a dead "#" href (fail-closed per the dead-end law): with no
        // href and no priceKey, render a disabled button rather than a no-op link.
        <Button fullWidth variant={variant} disabled aria-label={srLabel}>
          {label}
        </Button>
      )}
    </motion.div>
  );
}
