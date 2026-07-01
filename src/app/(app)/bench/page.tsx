import type { Metadata } from 'next';
import { BenchClient } from './bench-client';

export const metadata: Metadata = {
  title: 'The Instrument Bench',
  description:
    'Steam & refrigerant property tables, a searchable formula reference, and a map of where every topic lives in the codes — the reference bench for SOPEEC exam prep.',
};
export const dynamic = 'force-dynamic';

/**
 * The Tools zone's real surface (feature roadmap #11/#12) — replaces the bare
 * Coming-Soon stub. Tables + formulas + code map ship from the existing
 * verified-flagged dataset; working calculators + the jurisdiction navigator
 * hold honest SOON slots inside the page.
 */
export default function BenchPage() {
  return <BenchClient />;
}
