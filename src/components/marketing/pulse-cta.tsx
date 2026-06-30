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
}: {
  label: string;
  href?: string;
  priceKey?: PriceKey;
  variant?: 'primary' | 'ghost';
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.div
      animate={reduced ? {} : { scale: [1, 1.035, 1] }}
      transition={reduced ? {} : { duration: 2, repeat: Infinity, ease: 'easeInOut' }}
    >
      {priceKey ? (
        <CheckoutButton priceKey={priceKey} label={label} highlighted={variant === 'primary'} />
      ) : (
        <Button asChild fullWidth variant={variant} className="shadow-accent">
          <Link href={href ?? '#'}>{label}</Link>
        </Button>
      )}
    </motion.div>
  );
}
