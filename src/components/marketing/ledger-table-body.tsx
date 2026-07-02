'use client';

import { motion } from 'framer-motion';
import { ledgerCascade, ledgerRow, reduce, useReducedMotionSafe, VIEW_GRID } from './motion';

/**
 * LedgerTableBody — the canonical price table's rows rule themselves into the
 * book top→bottom (the ledger being balanced in front of the buyer). Valid
 * table DOM (motion.tbody/motion.tr); prices arrive as pre-formatted strings —
 * money never animates. Reduced motion: rows render settled.
 */
export function LedgerTableBody({
  rows,
}: {
  rows: Array<{ label: string; paper: string; whole: string }>;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <motion.tbody
      initial="initial"
      whileInView="enter"
      viewport={VIEW_GRID}
      variants={reduced ? reduce(ledgerCascade) : ledgerCascade}
    >
      {rows.map((r) => (
        <motion.tr
          key={r.label}
          variants={reduced ? reduce(ledgerRow) : ledgerRow}
          className="border-b border-border last:border-b-0"
        >
          <th scope="row" className="px-4 py-4 text-body font-semibold text-text sm:px-6">
            {r.label}
          </th>
          <td className="px-4 py-4 font-mono text-lg font-bold tabular-nums text-text sm:px-6">
            {r.paper}
            {/* block: every cell reads price / "one-time" uniformly — the old
                inline span broke after its hyphen leaving "time" dangling in
                narrow cells (audit finding). */}
            <span className="block font-sans text-label font-normal text-text-muted">one-time</span>
          </td>
          <td className="px-4 py-4 font-mono text-lg font-bold tabular-nums text-text sm:px-6">
            {r.whole}
            {/* block: every cell reads price / "one-time" uniformly — the old
                inline span broke after its hyphen leaving "time" dangling in
                narrow cells (audit finding). */}
            <span className="block font-sans text-label font-normal text-text-muted">one-time</span>
          </td>
        </motion.tr>
      ))}
    </motion.tbody>
  );
}
