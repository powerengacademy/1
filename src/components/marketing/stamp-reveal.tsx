'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { STAMP_REDUCED, stampLand, useReducedMotionSafe } from './motion';

/**
 * StampReveal — the guarantee stamp landing: descends fast, compresses on
 * contact, settles dead. Fires when fully staged center-view (amount 0.8,
 * once). THE ONLY STAMP ON THE SITE — scarcity is what makes it a ceremony.
 * Reduced motion: final state, no travel.
 */
export function StampReveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  if (reduced) {
    // STAMP_REDUCED is the identity state — a plain div IS the final render.
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      variants={stampLand}
      initial="initial"
      whileInView="enter"
      viewport={{ once: true, amount: 0.8 }}
    >
      {children}
    </motion.div>
  );
}
