import type { Metadata } from 'next';
import { ComingSoon } from '@/components/coming-soon';

export const metadata: Metadata = { title: 'The Instrument Bench' };
export const dynamic = 'force-dynamic';

export default function BenchPage() {
  return (
    <ComingSoon
      eyebrow="Tools"
      title="The Instrument Bench"
      description="Steam & refrigerant tables, working calculators (boiler efficiency, combustion & excess-air, PRV capacity, refrigeration COP, pump head), and a mastery-aware formula reference — each one shows its work and hands you straight into a drill. Plus a province-by-province jurisdiction navigator for booking your exam. Landing soon."
    />
  );
}
